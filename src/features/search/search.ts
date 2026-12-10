import type { JSONContent } from '@tiptap/react'

import type { Note } from '@/features/notes/types'
import { previewFromDoc } from '@/features/notes/utils'

/*
 * Busca local, sobre as notas que já estão no aparelho (o app guarda todas para
 * funcionar offline). Instantânea, funciona sem rede e ignora acentos e maiúsculas:
 * "acao" encontra "Ação".
 */

/**
 * Minúsculas e sem acentos. Para texto com caracteres acentuados compostos (o normal ao
 * digitar), mantém o comprimento — o destaque dos resultados depende disso.
 */
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
}

export type ParsedQuery = { terms: string[]; tags: string[] }

/** "reunião #trabalho q4" → termos ["reuniao", "q4"], tags ["trabalho"]. */
export function parseQuery(query: string): ParsedQuery {
  const terms: string[] = []
  const tags: string[] = []
  for (const raw of query.split(/\s+/)) {
    if (!raw) continue
    if (raw.startsWith('#') && raw.length > 1) tags.push(normalize(raw.slice(1)))
    else if (!raw.startsWith('#')) terms.push(normalize(raw))
  }
  return { terms, tags }
}

const bodyTextCache = new WeakMap<JSONContent, string>()

/**
 * Texto do corpo (sem a linha de título), memorizado por objeto: o cache troca o objeto
 * a cada edição, então notas não editadas não são reprocessadas a cada busca.
 */
export function bodyTextOf(content: JSONContent): string {
  let text = bodyTextCache.get(content)
  if (text === undefined) {
    text = previewFromDoc(content)
    bodyTextCache.set(content, text)
  }
  return text
}

export type SearchResult = {
  note: Note
  score: number
  /** Trecho do texto em volta do primeiro termo encontrado. */
  snippet: string
}

const SNIPPET_RADIUS = 60

function makeSnippet(text: string, normText: string, terms: string[]): string {
  if (normText.length !== text.length) return text.slice(0, SNIPPET_RADIUS * 2)
  const first = terms
    .map((t) => normText.indexOf(t))
    .filter((i) => i >= 0)
    .sort((a, b) => a - b)[0]
  if (first === undefined) return text.slice(0, SNIPPET_RADIUS * 2)
  const start = Math.max(0, first - SNIPPET_RADIUS)
  const end = Math.min(text.length, first + SNIPPET_RADIUS)
  return `${start > 0 ? '…' : ''}${text.slice(start, end).trim()}${end < text.length ? '…' : ''}`
}

export function searchNotes(
  notes: Note[],
  query: string,
  tagNamesOf: (noteId: string) => string[]
): SearchResult[] {
  const { terms, tags } = parseQuery(query)
  if (terms.length === 0 && tags.length === 0) return []

  const results: SearchResult[] = []
  for (const note of notes) {
    const noteTags = tagNamesOf(note.id).map(normalize)
    if (!tags.every((t) => noteTags.some((name) => name.startsWith(t)))) continue

    const title = normalize(note.title)
    const body = bodyTextOf(note.content)
    const normBody = normalize(body)

    let score = 0
    let matchedAll = true
    for (const term of terms) {
      const inTitle = title.includes(term)
      const inBody = normBody.includes(term)
      const inTags = noteTags.some((name) => name.includes(term))
      if (!inTitle && !inBody && !inTags) {
        matchedAll = false
        break
      }
      score += (inTitle ? 3 : 0) + (inBody ? 1 : 0) + (inTags ? 2 : 0)
      if (title.startsWith(term)) score += 2
    }
    if (!matchedAll) continue

    results.push({ note, score, snippet: makeSnippet(body, normBody, terms) })
  }

  return results.sort(
    (a, b) =>
      b.score - a.score || new Date(b.note.updatedAt).getTime() - new Date(a.note.updatedAt).getTime()
  )
}

/** Divide o texto em pedaços marcando onde os termos aparecem (para destacar). */
export function highlightParts(text: string, terms: string[]): { text: string; match: boolean }[] {
  if (terms.length === 0 || !text) return [{ text, match: false }]
  const norm = normalize(text)
  // Texto com acentos já decompostos muda de tamanho ao normalizar: sem destaque.
  if (norm.length !== text.length) return [{ text, match: false }]
  const marks = new Array<boolean>(text.length).fill(false)
  for (const term of terms) {
    if (!term) continue
    let from = norm.indexOf(term)
    while (from !== -1) {
      for (let i = from; i < from + term.length; i++) marks[i] = true
      from = norm.indexOf(term, from + term.length)
    }
  }

  const parts: { text: string; match: boolean }[] = []
  let current = ''
  let currentMatch = marks[0] ?? false
  for (let i = 0; i < text.length; i++) {
    if (marks[i] !== currentMatch) {
      if (current) parts.push({ text: current, match: currentMatch })
      current = ''
      currentMatch = marks[i]
    }
    current += text[i]
  }
  if (current) parts.push({ text: current, match: currentMatch })
  return parts
}
