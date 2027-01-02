/*
 * Histórico de versões das notas (compartilhado entre servidor e tela).
 *
 * Antes de salvar por cima, o servidor guarda uma cópia do que estava lá, no máximo uma
 * a cada VERSION_GAP_MINUTES por nota: fica o começo de cada "sessão" de edição.
 */

export const VERSION_GAP_MINUTES = 10
/** Quantos dias de histórico cada plano vê. */
export const FREE_HISTORY_DAYS = 7
export const PRO_HISTORY_DAYS = 365
/** Teto por nota (as mais antigas saem primeiro). */
export const MAX_VERSIONS_PER_NOTE = 200

export function historyDays(isPro: boolean) {
  return isPro ? PRO_HISTORY_DAYS : FREE_HISTORY_DAYS
}

export type NoteVersionSummary = {
  id: string
  title: string
  wordCount: number
  createdAt: Date
}
