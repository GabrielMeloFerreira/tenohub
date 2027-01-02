/*
 * IA do Tenohub (compartilhado entre servidor e tela): ações, limites por plano e o
 * preço da assinatura de IA ("Tenohub IA", no estilo do Notion AI). Centavos de real.
 */

export const AI_ACTIONS = ['summarize', 'tasks', 'improve', 'fix', 'shorter', 'continue', 'translate', 'ask'] as const
export type AiAction = (typeof AI_ACTIONS)[number]

export const AI_ACTION_LABELS: Record<AiAction, string> = {
  summarize: 'Resumir',
  tasks: 'Transformar em tarefas',
  improve: 'Melhorar a escrita',
  fix: 'Corrigir ortografia e gramática',
  shorter: 'Deixar mais curto',
  continue: 'Continuar escrevendo',
  translate: 'Traduzir',
  ask: 'Pedir à IA…',
}

export const AI_LANGUAGES = ['inglês', 'espanhol', 'português', 'francês', 'alemão', 'italiano', 'japonês'] as const

/** Usos por mês (cada pedido conta 1). */
export const AI_LIMITS = { free: 10, pro: 50, addon: 500 } as const
export type AiSource = keyof typeof AI_LIMITS

export const AI_ADDON = {
  name: 'Tenohub IA',
  monthlyCents: 1990,
  months: 1,
} as const

/** Texto máximo enviado (cerca de 10 mil palavras). Mais que isso: avisamos, não cortamos. */
export const AI_MAX_CHARS = 40_000
export const AI_MAX_INSTRUCTION = 1_000

export type AiStatus = {
  /** A chave da IA está configurada no servidor. */
  configured: boolean
  source: AiSource
  limit: number
  used: number
  /** Assinatura de IA ativa: até quando vale (cartão renova). */
  addonUntil: Date | null
}

/** "2027-01": o mês de uso (UTC). */
export function usagePeriod(now = new Date()) {
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`
}
