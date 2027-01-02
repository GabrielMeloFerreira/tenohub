import type Anthropic from '@anthropic-ai/sdk'
import { and, eq } from 'drizzle-orm'
import type Stripe from 'stripe'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { POST as ai } from '@/app/api/ai/route'
import { AI_LIMITS, usagePeriod } from '@/features/ai/catalog'
import { setClaudeClient } from '@/features/ai/server/claude'
import { aiStatus } from '@/features/ai/server/usage'
import { aiCheckoutSessionParams, applyStripeEvent } from '@/features/pro/server/stripe'
import { db } from '@/server/db'
import { addonSubscriptions, aiUsage, subscriptions } from '@/server/db/schema'
import { signInAs } from './auth-state'
import { ALICE, hasTestDb, resetDb } from './db'

type FakeOptions = { chunks?: string[]; fail?: boolean; stop?: string; parsed?: unknown }

function fakeClaude({ chunks = ['Olá', ' mundo'], fail = false, stop = 'end_turn', parsed = null }: FakeOptions = {}) {
  const calls: Record<string, unknown>[] = []
  const client = {
    beta: {
      messages: {
        stream: (params: Record<string, unknown>) => {
          calls.push(params)
          if (fail) throw new Error('fora do ar')
          return {
            async *[Symbol.asyncIterator]() {
              for (const text of chunks) yield { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } }
            },
            finalMessage: async () => ({ stop_reason: stop, usage: { input_tokens: 100, output_tokens: 20 } }),
          }
        },
        parse: async (params: Record<string, unknown>) => {
          calls.push(params)
          if (fail) throw new Error('fora do ar')
          return { stop_reason: stop, parsed_output: parsed, usage: { input_tokens: 80, output_tokens: 30 } }
        },
      },
    },
  }
  return { client: client as unknown as Anthropic, calls }
}

async function ask(body: object) {
  const res = await ai(new Request('https://app.test/api/ai', { method: 'POST', body: JSON.stringify(body) }))
  const text = await res.text()
  const events = res.headers.get('content-type')?.includes('ndjson')
    ? text.trim().split('\n').map((l) => JSON.parse(l))
    : [JSON.parse(text)]
  return { status: res.status, events }
}

async function usage() {
  const [row] = await db.select().from(aiUsage).where(and(eq(aiUsage.userId, ALICE), eq(aiUsage.period, usagePeriod())))
  return row ?? null
}

describe.skipIf(!hasTestDb)('IA (integração)', () => {
  beforeEach(async () => {
    await resetDb()
    signInAs(ALICE, {}, { email: 'alice@exemplo.com' })
  })
  afterEach(() => {
    setClaudeClient(undefined)
    vi.unstubAllEnvs()
  })

  it('sem chave configurada: indisponível e não gasta uso', async () => {
    setClaudeClient(null)
    const r = await ask({ action: 'summarize', text: 'Uma nota' })
    expect(r.status).toBe(503)
    expect(await usage()).toBeNull()
  })

  it('responde aos poucos, conta o uso e guarda os tokens', async () => {
    const fake = fakeClaude()
    setClaudeClient(fake.client)
    const r = await ask({ action: 'improve', text: 'texto ruim' })
    expect(r.status).toBe(200)
    expect(r.events.filter((e) => e.t === 'delta').map((e) => e.v).join('')).toBe('Olá mundo')
    expect(r.events.at(-1)).toMatchObject({ t: 'done', used: 1, limit: AI_LIMITS.free })
    expect(await usage()).toMatchObject({ requests: 1, inputTokens: 100, outputTokens: 20 })
    // Modelo padrão com fallback do servidor ligado; o texto vai marcado como conteúdo.
    expect(fake.calls[0]).toMatchObject({ model: 'claude-opus-5-6', fallbacks: 'default', betas: ['server-side-fallback-2026-07-01'] })
    expect(JSON.stringify(fake.calls[0].messages)).toContain('<nota>')
  })

  it('falha antes de responder devolve o uso; recusa também', async () => {
    setClaudeClient(fakeClaude({ fail: true }).client)
    const r = await ask({ action: 'summarize', text: 'x' })
    expect(r.events.at(-1)).toMatchObject({ t: 'error' })
    expect(await usage()).toMatchObject({ requests: 0 })

    setClaudeClient(fakeClaude({ chunks: [], stop: 'refusal' }).client)
    const refused = await ask({ action: 'summarize', text: 'x' })
    expect(refused.events.at(-1)).toMatchObject({ t: 'error', message: expect.stringContaining('não pode ajudar') })
    expect(await usage()).toMatchObject({ requests: 0 })
  })

  it('limite do mês: grátis 10, Pro 50, assinatura de IA 500', async () => {
    setClaudeClient(fakeClaude().client)
    await db.insert(aiUsage).values({ userId: ALICE, period: usagePeriod(), requests: AI_LIMITS.free })
    const blocked = await ask({ action: 'summarize', text: 'x' })
    expect(blocked.status).toBe(429)
    expect(blocked.events[0]).toMatchObject({ error: 'limit', limit: AI_LIMITS.free })

    await db.insert(subscriptions).values({ userId: ALICE, plan: 'pro', status: 'active' })
    expect((await ask({ action: 'summarize', text: 'x' })).status).toBe(200)
    expect(await aiStatus({ id: ALICE })).toMatchObject({ source: 'pro', limit: AI_LIMITS.pro, used: AI_LIMITS.free + 1 })

    await db.insert(addonSubscriptions).values({ userId: ALICE, addon: 'ai', status: 'active', currentPeriodEnd: new Date(Date.now() + 86_400_000) })
    expect(await aiStatus({ id: ALICE })).toMatchObject({ source: 'addon', limit: AI_LIMITS.addon })
  })

  it('entrada inválida e texto longo demais são recusados sem gastar', async () => {
    setClaudeClient(fakeClaude().client)
    expect((await ask({ action: 'voar', text: 'x' })).status).toBe(400)
    expect((await ask({ action: 'ask', text: 'x' })).status).toBe(400)
    const long = await ask({ action: 'summarize', text: 'a'.repeat(40_001) })
    expect(long.status).toBe(400)
    expect(long.events[0].message).toContain('longo demais')
    expect(await usage()).toBeNull()
  })

  it('transformar em tarefas: lista limpa (título vazio e data inválida saem)', async () => {
    setClaudeClient(
      fakeClaude({ parsed: { tasks: [{ title: ' Ligar para o banco ', due: '2027-02-01' }, { title: ' ', due: null }, { title: 'Comprar pão', due: 'amanhã' }] } })
        .client
    )
    const r = await ask({ action: 'tasks', text: 'ligar pro banco dia 1, comprar pão' })
    expect(r.events[0]).toMatchObject({
      t: 'tasks',
      items: [
        { title: 'Ligar para o banco', due: '2027-02-01' },
        { title: 'Comprar pão', due: null },
      ],
    })
  })

  it('modelo trocado por AI_MODEL; o Haiku vai sem fallback', async () => {
    vi.stubEnv('AI_MODEL', 'claude-haiku-5-5')
    const fake = fakeClaude()
    setClaudeClient(fake.client)
    await ask({ action: 'fix', text: 'x' })
    expect(fake.calls[0].model).toBe('claude-haiku-5-5')
    expect(fake.calls[0]).not.toHaveProperty('fallbacks')
  })
})

describe.skipIf(!hasTestDb)('assinatura de IA no Stripe (integração)', () => {
  beforeEach(async () => {
    await resetDb()
  })

  const event = (type: string, object: object) => ({ id: `evt_${type}`, type, data: { object } }) as unknown as Stripe.Event
  const stripe = (sub: object) => ({ subscriptions: { retrieve: async () => sub } }) as unknown as Pick<Stripe, 'subscriptions'>

  it('checkout da IA leva product=ai nos metadados e o preço do catálogo', () => {
    const params = aiCheckoutSessionParams({ userId: ALICE, email: null, customerId: 'cus_1', method: 'card', siteUrl: 'https://app.test' })
    expect(params).toMatchObject({ mode: 'subscription', metadata: { product: 'ai' }, subscription_data: { metadata: { product: 'ai' } } })
    expect(params.line_items![0].price_data).toMatchObject({ unit_amount: 1990, recurring: { interval: 'month' } })
  })

  it('Pix da IA soma um mês (sem mexer no Pro); cartão sincroniza; cancelado volta ao limite do plano', async () => {
    const session = { id: 'cs_ai_1', mode: 'payment', payment_status: 'paid', client_reference_id: ALICE, customer: 'cus_a', metadata: { userId: ALICE, product: 'ai' } }
    await applyStripeEvent(event('checkout.session.completed', session), stripe({}))
    await applyStripeEvent(event('checkout.session.completed', session), stripe({}))
    const [row] = await db.select().from(addonSubscriptions)
    expect(row).toMatchObject({ status: 'active', externalId: 'cs_ai_1', customerId: 'cus_a' })
    expect(row.currentPeriodEnd!.getTime()).toBeLessThan(Date.now() + 32 * 86_400_000)
    expect(await db.select().from(subscriptions)).toEqual([])
    expect(await aiStatus({ id: ALICE })).toMatchObject({ source: 'addon' })

    const sub = { id: 'sub_ai', status: 'active', customer: 'cus_a', metadata: { userId: ALICE, product: 'ai' }, items: { data: [{ current_period_end: Math.floor(Date.now() / 1000) + 30 * 86400 }] } }
    await applyStripeEvent(event('customer.subscription.updated', sub), stripe(sub))
    expect((await db.select().from(addonSubscriptions))[0]).toMatchObject({ externalId: 'sub_ai', status: 'active' })

    const canceled = { ...sub, status: 'canceled' }
    await applyStripeEvent(event('customer.subscription.deleted', canceled), stripe(canceled))
    expect(await aiStatus({ id: ALICE })).toMatchObject({ source: 'free', limit: AI_LIMITS.free })
    expect(await db.select().from(subscriptions)).toEqual([])
  })
})
