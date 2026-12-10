import type { Mutation, QueryClient } from '@tanstack/react-query'

import * as writes from '@/lib/pending-writes'
import { saveQueue } from './save-queue'

/** id da nota afetada por uma mutation de nota, ou null. */
export function noteIdOf(mutation: Mutation<unknown, Error, unknown, unknown>): string | null {
  const key = mutation.options.mutationKey
  if (!key || key[0] !== 'notes') return null
  const vars = mutation.state.variables as { id?: unknown } | undefined
  return typeof vars?.id === 'string' ? vars.id : null
}

export function markWritten(noteId: string) {
  writes.markWritten('notes', noteId)
}

/** Notas: além das mutations, conta o texto ainda no debounce do editor. */
export function hasPendingWrites(qc: QueryClient, noteId: string, since?: number): boolean {
  return saveQueue.has(noteId) || writes.hasPendingWrites(qc, 'notes', noteId, since)
}
