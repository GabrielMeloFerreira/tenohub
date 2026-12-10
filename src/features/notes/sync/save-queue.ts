import type { JSONContent } from '@tiptap/react'

/*
 * Debounce dos saves de conteúdo, por nota.
 *
 * Cada tecla atualiza o cache na hora (a lista e o título reagem ao vivo), mas o envio
 * ao servidor espera uma pausa na digitação. Vive fora do React de propósito: o save
 * pendente não pode depender de o editor continuar montado (trocar de tela, fechar a
 * aba e fazer logout chamam flushAll).
 */

const DEBOUNCE_MS = 800

type Flusher = (noteId: string, content: JSONContent) => void

const pending = new Map<string, JSONContent>()
const timers = new Map<string, ReturnType<typeof setTimeout>>()
const listeners = new Set<() => void>()
let flusher: Flusher | null = null
let version = 0

function notify() {
  version += 1
  listeners.forEach((l) => l())
}

function clearTimer(noteId: string) {
  const t = timers.get(noteId)
  if (t) clearTimeout(t)
  timers.delete(noteId)
}

export const saveQueue = {
  /** Quem envia de fato (registrado pelo Providers, que tem acesso ao QueryClient). */
  setFlusher(fn: Flusher | null) {
    flusher = fn
  },

  schedule(noteId: string, content: JSONContent) {
    pending.set(noteId, content)
    clearTimer(noteId)
    timers.set(
      noteId,
      setTimeout(() => saveQueue.flush(noteId), DEBOUNCE_MS)
    )
    notify()
  },

  /** Envia agora o que estiver pendente da nota. */
  flush(noteId: string | null | undefined) {
    if (!noteId) return
    clearTimer(noteId)
    const content = pending.get(noteId)
    if (content === undefined) return
    pending.delete(noteId)
    notify()
    flusher?.(noteId, content)
  },

  flushAll() {
    for (const noteId of [...pending.keys()]) saveQueue.flush(noteId)
  },

  /** Descarta o pendente (conflito resolvido, nota apagada, logout). */
  drop(noteId: string) {
    clearTimer(noteId)
    if (pending.delete(noteId)) notify()
  },

  clear() {
    timers.forEach(clearTimeout)
    timers.clear()
    if (pending.size > 0) {
      pending.clear()
      notify()
    }
  },

  has(noteId: string) {
    return pending.has(noteId)
  },

  get size() {
    return pending.size
  },

  /** Para useSyncExternalStore. */
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },

  getVersion() {
    return version
  },
}
