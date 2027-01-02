'use server'

import { and, eq } from 'drizzle-orm'
import { z } from 'zod'

import { fail, ok, parseInput, type ActionResult } from '@/lib/action-result'
import { requireUser } from '@/server/auth'
import { db } from '@/server/db'
import { addonSubscriptions, subscriptions } from '@/server/db/schema'
import { getPlan } from '@/server/plan'
import { siteUrl } from '@/server/site-url'
import { checkoutSchema, PAYMENT_METHODS, type CheckoutInput } from '../catalog'
import { aiCheckoutSessionParams, checkoutSessionParams, getStripe } from './stripe'

const UNAVAILABLE = 'O pagamento ainda não está disponível. Nenhuma cobrança foi feita.'

/**
 * Inicia a assinatura do Pro: cria a sessão de checkout no Stripe (preço do catálogo,
 * nunca vindo do cliente) e devolve a URL da página de pagamento. A assinatura em si é
 * gravada pelo webhook (/api/webhooks/stripe), não aqui.
 *
 * Quem paga com cartão já é assinante e não assina de novo; quem pagou um período no Pix
 * pode pagar outro (soma ao que falta). Quem está no teste grátis pode assinar.
 */
export async function startCheckout(input: CheckoutInput): Promise<ActionResult<{ url: string }>> {
  const user = await requireUser()
  const parsed = parseInput(checkoutSchema, input)
  if (!parsed.success) return parsed.failure
  const { cycle, method } = parsed.data

  const [row] = await db.select().from(subscriptions).where(eq(subscriptions.userId, user.id)).limit(1)
  const plan = await getPlan(user)
  if (plan.courtesy && !plan.courtesy.until) {
    return fail('conflict', 'Seu Pro é cortesia e não expira: não precisa assinar.')
  }
  // Cortesia com prazo pode assinar para continuar depois dela.
  const paying = plan.tier === 'pro' && plan.trialDaysLeft === null && !plan.courtesy
  const pixPeriod = row?.provider === 'stripe' && Boolean(row.externalId?.startsWith('cs_'))
  if (paying && !(pixPeriod && method === 'pix')) {
    return fail('conflict', 'Você já é assinante do Pro.')
  }

  const stripe = getStripe()
  if (!stripe) return fail('unavailable', UNAVAILABLE)

  try {
    const session = await stripe.checkout.sessions.create(
      checkoutSessionParams({
        userId: user.id,
        email: user.email ?? null,
        customerId: row?.customerId ?? null,
        cycle,
        method,
        siteUrl: await siteUrl(),
      })
    )
    if (!session.url) return fail('unavailable', UNAVAILABLE)
    return ok({ url: session.url })
  } catch (e) {
    console.error('[stripe] falha ao criar o checkout:', e)
    return fail('unavailable', 'Não foi possível abrir o pagamento agora. Tente de novo em instantes.')
  }
}

async function addonOf(userId: string) {
  const [row] = await db
    .select()
    .from(addonSubscriptions)
    .where(and(eq(addonSubscriptions.userId, userId), eq(addonSubscriptions.addon, 'ai')))
    .limit(1)
  return row ?? null
}

const aiCheckoutSchema = z.object({ method: z.enum(PAYMENT_METHODS, { error: 'Forma de pagamento inválida.' }) })

/**
 * Assinatura de IA ("Tenohub IA"), à parte do Pro. Quem já tem no cartão não assina de
 * novo; no Pix, um novo pagamento soma mais um mês.
 */
export async function startAiCheckout(input: z.input<typeof aiCheckoutSchema>): Promise<ActionResult<{ url: string }>> {
  const user = await requireUser()
  const parsed = parseInput(aiCheckoutSchema, input)
  if (!parsed.success) return parsed.failure
  const { method } = parsed.data

  const [addon, [pro]] = await Promise.all([
    addonOf(user.id),
    db.select().from(subscriptions).where(eq(subscriptions.userId, user.id)).limit(1),
  ])
  const liveCard =
    addon?.externalId?.startsWith('sub_') &&
    (addon.status === 'active' || addon.status === 'trialing') &&
    !(addon.currentPeriodEnd && addon.currentPeriodEnd.getTime() < Date.now())
  if (liveCard) return fail('conflict', 'Você já tem a assinatura de IA no cartão.')

  const stripe = getStripe()
  if (!stripe) return fail('unavailable', UNAVAILABLE)
  try {
    const session = await stripe.checkout.sessions.create(
      aiCheckoutSessionParams({
        userId: user.id,
        email: user.email ?? null,
        customerId: pro?.customerId ?? addon?.customerId ?? null,
        method,
        siteUrl: await siteUrl(),
      })
    )
    if (!session.url) return fail('unavailable', UNAVAILABLE)
    return ok({ url: session.url })
  } catch (e) {
    console.error('[stripe] falha ao criar o checkout da IA:', e)
    return fail('unavailable', 'Não foi possível abrir o pagamento agora. Tente de novo em instantes.')
  }
}

/** Portal de cobrança do Stripe: trocar o cartão, ver faturas, cancelar a assinatura. */
export async function openBillingPortal(): Promise<ActionResult<{ url: string }>> {
  const user = await requireUser()
  const stripe = getStripe()
  if (!stripe) return fail('unavailable', UNAVAILABLE)

  const [[row], addon] = await Promise.all([
    db.select().from(subscriptions).where(eq(subscriptions.userId, user.id)).limit(1),
    addonOf(user.id),
  ])
  const customerId = row?.customerId ?? addon?.customerId
  if (!customerId) return fail('not_found', 'Não há assinatura no cartão para gerenciar.')

  try {
    const portal = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: `${await siteUrl()}/?tela=pro`,
      locale: 'pt-BR',
    })
    return ok({ url: portal.url })
  } catch (e) {
    console.error('[stripe] falha ao abrir o portal:', e)
    return fail('unavailable', 'Não foi possível abrir o portal de cobrança agora.')
  }
}
