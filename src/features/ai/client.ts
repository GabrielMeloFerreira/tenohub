import type { JSONContent } from '@tiptap/react'

import type { AiAction } from './catalog'

/*
 * Lado do app da IA: chama /api/ai e lê a resposta em partes (uma linha JSON por evento),
 * e converte o texto da resposta em blocos do editor.
 */

export type AiRequest = { action: AiAction; text: string; instruction?: string; language?: string }
export type AiTaskItem = { title: string; due: string | null }
export type AiOutcome =
  | { ok: true; kind: 'text'; text: string; used: number; limit: number; truncated: boolean }
  | { ok: true; kind: 'tasks'; items: AiTaskItem[]; used: number; limit: number }
  | { ok: false; reason: 'limit' | 'unavailable' | 'error'; message: string }

export async function runAi(req: AiRequest, onDelta: (text: string) => void, signal?: AbortSignal): Promise<AiOutcome> {
  let res: Response
  try {
    res = await fetch('/api/ai', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(req),
      signal,
    })
  } catch {
    return { ok: false, reason: 'error', message: 'Sem conexão. A IA precisa de internet.' }
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string; message?: string } | null
    return {
      ok: false,
      reason: res.status === 429 ? 'limit' : res.status === 503 ? 'unavailable' : 'error',
      message: body?.message ?? 'A IA não conseguiu responder agora.',
    }
  }
  if (!res.body) return { ok: false, reason: 'error', message: 'Resposta vazia.' }

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let text = ''
  let outcome: AiOutcome | null = null
  const handle = (line: string) => {
    if (!line.trim()) return
    const event = JSON.parse(line) as
      | { t: 'delta'; v: string }
      | { t: 'done'; used: number; limit: number; truncated?: boolean }
      | { t: 'tasks'; items: AiTaskItem[]; used: number; limit: number }
      | { t: 'error'; message: string }
    if (event.t === 'delta') {
      text += event.v
      onDelta(text)
    } else if (event.t === 'done') {
      outcome = { ok: true, kind: 'text', text, used: event.used, limit: event.limit, truncated: Boolean(event.truncated) }
    } else if (event.t === 'tasks') {
      outcome = { ok: true, kind: 'tasks', items: event.items, used: event.used, limit: event.limit }
    } else {
      outcome = { ok: false, reason: 'error', message: event.message }
    }
  }
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      let i: number
      while ((i = buffer.indexOf('\n')) >= 0) {
        handle(buffer.slice(0, i))
        buffer = buffer.slice(i + 1)
      }
    }
    handle(buffer)
  } catch {
    if (!outcome) return { ok: false, reason: 'error', message: 'A conexão caiu no meio da resposta.' }
  }
  return outcome ?? { ok: false, reason: 'error', message: 'A IA não terminou a resposta.' }
}

const para = (text: string): JSONContent => ({ type: 'paragraph', content: text ? [{ type: 'text', text }] : undefined })

/** Texto da IA ("# título", "- item", "1. item") → blocos do editor. */
export function textToBlocks(text: string): JSONContent[] {
  const blocks: JSONContent[] = []
  // Lista em andamento (num objeto: o TypeScript não acompanha variável mudada em closure).
  const open: { list: { type: 'bulletList' | 'orderedList'; items: string[] } | null } = { list: null }
  const flush = () => {
    const list = open.list
    if (!list) return
    blocks.push({
      type: list.type,
      ...(list.type === 'orderedList' ? { attrs: { start: 1 } } : {}),
      content: list.items.map((t) => ({ type: 'listItem', content: [para(t)] })),
    })
    open.list = null
  }
  for (const raw of text.replace(/\r/g, '').split('\n')) {
    const line = raw.trimEnd()
    const bullet = /^\s*[-*•]\s+(.*)$/.exec(line)
    const numbered = /^\s*\d+[.)]\s+(.*)$/.exec(line)
    const heading = /^(#{1,3})\s+(.*)$/.exec(line)
    if (bullet || numbered) {
      const type = bullet ? 'bulletList' : 'orderedList'
      if (open.list && open.list.type !== type) flush()
      open.list ??= { type, items: [] }
      open.list.items.push((bullet ?? numbered)![1].replace(/\*\*/g, ''))
      continue
    }
    flush()
    if (heading) {
      blocks.push({ type: 'heading', attrs: { level: Math.min(3, heading[1].length + 1) }, content: [{ type: 'text', text: heading[2] }] })
    } else if (line.trim()) blocks.push(para(line.replace(/\*\*/g, '')))
  }
  flush()
  return blocks
}
