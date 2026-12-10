import type { Note } from '../types'

/**
 * Junta a lista vinda do servidor com o cache local.
 *
 * Um refetch não pode apagar o que ainda não foi sincronizado. Para cada nota:
 * - com escrita local pendente (`keepLocal`): fica a versão local — inclusive a ausência,
 *   se ela foi para a lixeira aqui e o servidor ainda não sabe;
 * - com versão local maior que a do servidor: a leitura do servidor é anterior ao nosso
 *   último save (as rotas GET rodam em paralelo com os saves), fica a local;
 * - nos demais casos vale o servidor (é assim que chegam edições de outros dispositivos).
 * Notas só locais (criadas offline) continuam enquanto tiverem escrita pendente.
 */
export function mergeNotes(
  server: Note[],
  local: Note[],
  keepLocal: (noteId: string) => boolean
): Note[] {
  const localById = new Map(local.map((n) => [n.id, n]))
  const seen = new Set<string>()
  const result: Note[] = []

  for (const remote of server) {
    seen.add(remote.id)
    const mine = localById.get(remote.id)

    if (keepLocal(remote.id)) {
      if (mine) result.push(mine)
      continue
    }
    if (mine && mine.version > remote.version) {
      result.push(mine)
      continue
    }
    result.push(remote)
  }

  for (const mine of local) {
    if (!seen.has(mine.id) && keepLocal(mine.id)) result.push(mine)
  }

  return result
}

/** Ordem da lista: fixadas primeiro, depois as editadas mais recentemente. */
export function sortNotes(notes: Note[]): Note[] {
  return [...notes].sort((a, b) => {
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1
    return toTime(b.updatedAt) - toTime(a.updatedAt)
  })
}

function toTime(value: Date | string): number {
  return value instanceof Date ? value.getTime() : new Date(value).getTime()
}
