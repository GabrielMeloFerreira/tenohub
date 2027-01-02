import 'server-only'

import Anthropic from '@anthropic-ai/sdk'

/*
 * Cliente do Claude (API da Anthropic). Chave em ANTHROPIC_API_KEY; sem ela, a IA fica
 * "não configurada" e nada é cobrado. O modelo pode ser trocado por AI_MODEL (ver README).
 */

export const DEFAULT_AI_MODEL = 'claude-opus-5-6'

let client: Anthropic | null | undefined

export function getClaude(): Anthropic | null {
  if (client === undefined) client = process.env.ANTHROPIC_API_KEY ? new Anthropic() : null
  return client
}

/** Só para os testes. */
export function setClaudeClient(next: Anthropic | null | undefined) {
  client = next
}

export function aiModel() {
  return process.env.AI_MODEL?.trim() || DEFAULT_AI_MODEL
}

/**
 * Modelos com fallback no servidor (se o modelo recusar um pedido por engano, outro
 * modelo responde na mesma chamada). O Haiku não tem.
 */
export function supportsFallbacks(model: string) {
  return /^claude-(opus-5|sonnet-5-[56]|fable-5|mythos-5)/.test(model)
}
