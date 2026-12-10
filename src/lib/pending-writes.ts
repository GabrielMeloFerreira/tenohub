import type { Mutation, QueryClient } from '@tanstack/react-query'

/*
 * "Este registro tem escrita local ainda não confirmada pelo servidor?"
 *
 * Usado ao juntar um refetch com o cache: o que ainda não sincronizou não pode ser
 * sobrescrito pela leitura do servidor. Considera as mutations em andamento ou pausadas
 * (fila offline) e as que terminaram há pouco — uma leitura que começou antes de o save
 * terminar pode ter lido o banco antes do commit.
 */

export type Entity = 'notes' | 'folders' | 'tags' | 'tasks'

const recentWrites = new Map<string, number>()
const key = (entity: Entity, id: string) => `${entity}:${id}`

/** ids que a mutation afeta: `variables.id`, e `noteId`/`tagId` para os vínculos de tag. */
export function idsOf(mutation: Mutation<unknown, Error, unknown, unknown>): string[] {
  const vars = mutation.state.variables as Record<string, unknown> | undefined
  if (!vars) return []
  return ['id', 'noteId', 'tagId'].flatMap((k) => (typeof vars[k] === 'string' ? [vars[k] as string] : []))
}

function entityOf(mutation: Mutation<unknown, Error, unknown, unknown>): string | undefined {
  return mutation.options.mutationKey?.[0] as string | undefined
}

export function markWritten(entity: Entity, id: string) {
  recentWrites.set(key(entity, id), Date.now())
}

export function hasPendingWrites(qc: QueryClient, entity: Entity, id: string, since?: number) {
  if (since !== undefined && (recentWrites.get(key(entity, id)) ?? 0) >= since) return true
  return qc
    .getMutationCache()
    .getAll()
    .some((m) => m.state.status === 'pending' && entityOf(m) === entity && idsOf(m).includes(id))
}

/** Alguma escrita desta entidade pendente (ou recém-terminada desde `since`)? */
export function hasAnyPendingWrites(qc: QueryClient, entity: Entity, since?: number) {
  if (since !== undefined) {
    for (const [k, at] of recentWrites) if (k.startsWith(`${entity}:`) && at >= since) return true
  }
  return qc
    .getMutationCache()
    .getAll()
    .some((m) => m.state.status === 'pending' && entityOf(m) === entity)
}

export function clearRecentWrites() {
  recentWrites.clear()
}

/**
 * Junta lista do servidor com a local, por id: registros com escrita pendente ficam
 * como estão no cache (inclusive ausentes, se foram apagados aqui); o resto vem do
 * servidor. Registros só locais com escrita pendente (criados offline) continuam.
 */
export function mergeById<T extends { id: string }>(
  server: T[],
  local: T[],
  keepLocal: (id: string) => boolean
): T[] {
  const localById = new Map(local.map((item) => [item.id, item]))
  const seen = new Set<string>()
  const result: T[] = []
  for (const remote of server) {
    seen.add(remote.id)
    if (keepLocal(remote.id)) {
      const mine = localById.get(remote.id)
      if (mine) result.push(mine)
    } else {
      result.push(remote)
    }
  }
  for (const mine of local) if (!seen.has(mine.id) && keepLocal(mine.id)) result.push(mine)
  return result
}
