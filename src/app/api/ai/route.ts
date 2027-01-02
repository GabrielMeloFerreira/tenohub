import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { z } from 'zod'

import { AI_ACTIONS, AI_LANGUAGES, AI_MAX_CHARS, AI_MAX_INSTRUCTION, type AiAction } from '@/features/ai/catalog'
import { aiModel, getClaude, supportsFallbacks } from '@/features/ai/server/claude'
import { systemPrompt, userMessage } from '@/features/ai/server/prompts'
import { aiStatus, recordAiTokens, refundAiUse, reserveAiUse } from '@/features/ai/server/usage'
import { getCurrentUser } from '@/server/auth'

/*
 * POST /api/ai — pedido à IA (resumir, melhorar, traduzir…). A resposta vem aos poucos,
 * uma linha JSON por evento: {t:"delta",v} com o texto, depois {t:"done",used,limit} ou
 * {t:"error",message}. "Transformar em tarefas" responde de uma vez com {t:"tasks",items}.
 *
 * Cada pedido gasta 1 uso do mês (devolvido se a IA falhar antes de responder).
 */
export const dynamic = 'force-dynamic'
export const maxDuration = 60

const bodySchema = z.object({
  action: z.enum(AI_ACTIONS),
  text: z.string().trim().min(1, 'A nota está vazia.').max(AI_MAX_CHARS, 'Texto longo demais para a IA (máximo de 40 mil caracteres). Selecione um trecho.'),
  instruction: z.string().trim().max(AI_MAX_INSTRUCTION).optional(),
  language: z.enum(AI_LANGUAGES).optional(),
})

const TaskList = z.object({
  tasks: z.array(z.object({ title: z.string(), due: z.string().nullable() })),
})

const json = (body: unknown, status: number) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store' } })

function friendlyError(e: unknown) {
  if (e instanceof Anthropic.RateLimitError) return 'A IA está muito requisitada agora. Tente de novo em instantes.'
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) {
    console.error('[ia] chave da Anthropic inválida ou sem permissão:', e.message)
    return 'A IA não está disponível agora.'
  }
  if (e instanceof Anthropic.APIError) {
    console.error('[ia] erro da API:', e.status, e.message)
    return 'A IA não conseguiu responder agora. Tente de novo.'
  }
  console.error('[ia] falha:', e)
  return 'A IA não conseguiu responder agora. Tente de novo.'
}

export async function POST(request: Request) {
  const user = await getCurrentUser()
  if (!user) return json({ error: 'unauthorized' }, 401)

  const parsed = bodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return json({ error: 'invalid', message: parsed.error.issues[0]?.message ?? 'Pedido inválido.' }, 400)
  const { action, text, instruction, language } = parsed.data
  if (action === 'ask' && !instruction) return json({ error: 'invalid', message: 'Escreva o que você quer.' }, 400)

  const claude = getClaude()
  if (!claude) return json({ error: 'unavailable', message: 'A IA ainda não foi configurada neste servidor.' }, 503)

  const status = await aiStatus(user)
  const used = await reserveAiUse(user.id, status.limit)
  if (used === null) {
    return json(
      {
        error: 'limit',
        message: `Você usou os ${status.limit} pedidos de IA deste mês.`,
        source: status.source,
        limit: status.limit,
      },
      429
    )
  }

  const model = aiModel()
  const today = new Date().toISOString().slice(0, 10)
  const params: Params = {
    model,
    max_tokens: 8000,
    system: systemPrompt(action),
    messages: [{ role: 'user' as const, content: userMessage({ action, text, instruction, language, today }) }],
    // Se o modelo recusar por engano, outro responde na mesma chamada.
    ...(supportsFallbacks(model) ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const } : {}),
  }

  if (action === 'tasks') return extractTasks(claude, params, user.id, used, status.limit)
  return streamText(claude, params, action, user.id, used, status.limit)
}

type Params = {
  model: string
  max_tokens: number
  system: string
  messages: Anthropic.Beta.BetaMessageParam[]
  betas?: Anthropic.Beta.AnthropicBeta[]
  fallbacks?: 'default'
}

async function extractTasks(claude: Anthropic, params: Params, userId: string, used: number, limit: number) {
  try {
    const response = await claude.beta.messages.parse({
      ...params,
      output_config: { effort: 'low', format: betaZodOutputFormat(TaskList) },
    })
    await recordAiTokens(userId, response.usage.input_tokens, response.usage.output_tokens)
    if (response.stop_reason !== 'end_turn' || !response.parsed_output) {
      await refundAiUse(userId)
      const message =
        response.stop_reason === 'refusal'
          ? 'A IA não pode ajudar com este texto.'
          : 'A IA não conseguiu montar a lista agora. Tente de novo.'
      return json({ t: 'error', message }, 200)
    }
    const items = response.parsed_output.tasks
      .map((t) => ({ title: t.title.trim().slice(0, 200), due: /^\d{4}-\d{2}-\d{2}$/.test(t.due ?? '') ? t.due : null }))
      .filter((t) => t.title)
      .slice(0, 20)
    return json({ t: 'tasks', items, used, limit }, 200)
  } catch (e) {
    await refundAiUse(userId)
    return json({ t: 'error', message: friendlyError(e) }, 200)
  }
}

function streamText(claude: Anthropic, params: Params, action: AiAction, userId: string, used: number, limit: number) {
  const encoder = new TextEncoder()
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: object) => controller.enqueue(encoder.encode(JSON.stringify(event) + '\n'))
      let wrote = false
      try {
        const stream = claude.beta.messages.stream({
          ...params,
          // Pedidos curtos de texto: esforço baixo responde mais rápido e gasta menos.
          output_config: { effort: action === 'ask' || action === 'continue' ? 'medium' : 'low' },
        })
        for await (const event of stream) {
          if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
            wrote = true
            send({ t: 'delta', v: event.delta.text })
          }
        }
        const final = await stream.finalMessage()
        await recordAiTokens(userId, final.usage.input_tokens, final.usage.output_tokens)
        if (final.stop_reason === 'refusal') {
          if (!wrote) await refundAiUse(userId)
          send({ t: 'error', message: 'A IA não pode ajudar com este texto.' })
        } else {
          send({ t: 'done', used, limit, truncated: final.stop_reason === 'max_tokens' })
        }
      } catch (e) {
        if (!wrote) await refundAiUse(userId)
        send({ t: 'error', message: friendlyError(e) })
      } finally {
        controller.close()
      }
    },
  })
  return new Response(body, {
    headers: { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no' },
  })
}
