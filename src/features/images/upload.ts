'use client'

import { del, get, keys, set } from 'idb-keyval'

import { newId } from '@/lib/id'
import { createClient } from '@/lib/supabase/client'
import { toast } from '@/lib/toast'
import {
  IMAGE_BUCKET,
  MAX_IMAGE_BYTES,
  MAX_IMAGE_DIMENSION,
  imageFileError,
  imageObjectPath,
  imageSrc,
} from './constants'

/*
 * Envio de imagens das notas, no mesmo espírito offline-first do texto:
 *
 * 1. A imagem entra na nota na hora, com uma prévia local (URL do próprio arquivo).
 *    O `src` guardado já é o definitivo (/api/images/<id>), então a nota nunca fica
 *    com um endereço temporário.
 * 2. Em segundo plano: reduz fotos grandes, guarda o arquivo no IndexedDB e envia
 *    direto do navegador para o Supabase Storage (sem passar pelo servidor do app).
 * 3. Sem rede ou com erro passageiro, tenta de novo (ao voltar a conexão, com espera
 *    crescente e ao reabrir o app). O arquivo só sai do IndexedDB depois de enviado.
 */

export type UploadStatus = 'uploading' | 'waiting' | 'failed'

const IDB_PREFIX = 'tenohub-image:'
const SHRINK_ABOVE_BYTES = 1.5 * 1024 * 1024
const MAX_RETRY_MS = 5 * 60_000

type Stored = { id: string; blob: Blob; createdAt: number }

const previews = new Map<string, string>()
const statuses = new Map<string, UploadStatus>()
const pending = new Map<string, Blob>()
const inFlight = new Map<string, Promise<void>>()
const retryTimers = new Map<string, ReturnType<typeof setTimeout>>()
const attempts = new Map<string, number>()
const listeners = new Set<() => void>()

function emit() {
  listeners.forEach((fn) => fn())
}

function setStatus(id: string, status: UploadStatus | null) {
  if (status) statuses.set(id, status)
  else statuses.delete(id)
  emit()
}

/** Prévia local (enquanto a imagem não chegou ao servidor, ou até recarregar a página). */
export function localPreview(id: string): string | undefined {
  return previews.get(id)
}

export function uploadStatus(id: string): UploadStatus | undefined {
  return statuses.get(id)
}

export function subscribeUploads(fn: () => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function pendingUploadCount(): number {
  return pending.size
}

export class ImageFileError extends Error {}

/**
 * Prepara uma imagem para entrar na nota. Síncrono de propósito: quem chama insere o
 * nó no editor na mesma hora (sem risco de cair em outra nota se o usuário trocar de
 * nota enquanto a foto é reduzida). Lança ImageFileError se o arquivo não serve.
 */
export function addImage(file: File): { id: string; src: string } {
  const problem = imageFileError(file)
  if (problem) throw new ImageFileError(problem)

  ensureOnlineListener()
  const id = newId()
  previews.set(id, URL.createObjectURL(file))
  setStatus(id, 'uploading')
  void prepareAndUpload(id, file)
  return { id, src: imageSrc(id) }
}

async function prepareAndUpload(id: string, file: File) {
  const blob = await shrinkImage(file)
  if (blob.size > MAX_IMAGE_BYTES) {
    fail(id, 'A imagem passa de 10 MB mesmo depois de reduzida.')
    return
  }
  pending.set(id, blob)
  try {
    await set(IDB_PREFIX + id, { id, blob, createdAt: Date.now() } satisfies Stored)
  } catch {
    // Sem IndexedDB (ex.: navegação privada antiga): envia mesmo assim, só não sobrevive a recarregar.
  }
  await upload(id)
}

function fail(id: string, message: string) {
  pending.delete(id)
  void del(IDB_PREFIX + id).catch(() => {})
  setStatus(id, 'failed')
  toast('Não foi possível enviar a imagem', { description: message, type: 'error' })
}

type StorageErrorLike = { status?: number; statusCode?: string; code?: string; message?: string }

/** 'done': já está lá (retentativa depois de um envio que deu certo); 'permanent': não adianta repetir. */
function classify(error: StorageErrorLike): 'done' | 'permanent' | 'retry' {
  const code = String(error.statusCode ?? error.status ?? '')
  if (code === '409' || error.code === 'ResourceAlreadyExists' || /already exists|duplicate/i.test(error.message ?? '')) {
    return 'done'
  }
  if (code === '413' || code === '415' || error.code === 'EntityTooLarge' || error.code === 'InvalidMimeType') {
    return 'permanent'
  }
  return 'retry'
}

function upload(id: string): Promise<void> {
  const running = inFlight.get(id)
  if (running) return running

  const run = (async () => {
    const blob = pending.get(id)
    if (!blob) return
    clearTimeout(retryTimers.get(id))
    setStatus(id, 'uploading')
    try {
      const supabase = createClient()
      const {
        data: { session },
      } = await supabase.auth.getSession()
      if (!session) throw new Error('sem sessão')

      const { error } = await supabase.storage
        .from(IMAGE_BUCKET)
        .upload(imageObjectPath(session.user.id, id), blob, {
          contentType: blob.type,
          cacheControl: '31536000',
          upsert: false,
        })
      const outcome = error ? classify(error as StorageErrorLike) : 'done'
      if (outcome === 'permanent') {
        fail(id, 'O servidor recusou o arquivo (tamanho ou formato).')
        return
      }
      if (outcome === 'retry') throw error

      pending.delete(id)
      attempts.delete(id)
      await del(IDB_PREFIX + id).catch(() => {})
      setStatus(id, null)
    } catch {
      setStatus(id, 'waiting')
      scheduleRetry(id)
    }
  })().finally(() => inFlight.delete(id))

  inFlight.set(id, run)
  return run
}

function scheduleRetry(id: string) {
  const n = (attempts.get(id) ?? 0) + 1
  attempts.set(id, n)
  const delay = Math.min(MAX_RETRY_MS, 5000 * 2 ** (n - 1))
  clearTimeout(retryTimers.get(id))
  retryTimers.set(id, setTimeout(() => void upload(id), delay))
}

let onlineListener = false
function ensureOnlineListener() {
  if (onlineListener || typeof window === 'undefined') return
  onlineListener = true
  window.addEventListener('online', () => {
    for (const id of pending.keys()) void upload(id)
  })
}

let resumed = false
/** Na abertura do app: retoma os envios que ficaram pendentes (aba fechada, sem rede…). */
export async function resumePendingUploads() {
  if (resumed) return
  resumed = true
  ensureOnlineListener()
  let all: IDBValidKey[]
  try {
    all = await keys()
  } catch {
    return
  }
  for (const key of all) {
    if (typeof key !== 'string' || !key.startsWith(IDB_PREFIX)) continue
    const stored = (await get(key).catch(() => undefined)) as Stored | undefined
    if (!stored?.blob || !stored.id) {
      await del(key).catch(() => {})
      continue
    }
    if (pending.has(stored.id)) continue
    pending.set(stored.id, stored.blob)
    if (!previews.has(stored.id)) previews.set(stored.id, URL.createObjectURL(stored.blob))
    void upload(stored.id)
  }
}

/** Logout: espera os envios em andamento por até `timeoutMs`. true = nada pendente. */
export async function waitForUploads(timeoutMs: number): Promise<boolean> {
  const started = Date.now()
  while (pending.size > 0 && Date.now() - started < timeoutMs) {
    for (const id of pending.keys()) void upload(id)
    await new Promise((r) => setTimeout(r, 200))
  }
  return pending.size === 0
}

/** Logout: descarta a fila (memória e IndexedDB) para não enviar na conta de outra pessoa. */
export async function clearPendingUploads() {
  retryTimers.forEach(clearTimeout)
  retryTimers.clear()
  pending.clear()
  attempts.clear()
  statuses.clear()
  try {
    const all = await keys()
    await Promise.all(
      all.filter((k) => typeof k === 'string' && k.startsWith(IDB_PREFIX)).map((k) => del(k))
    )
  } catch {
    // sem IndexedDB
  }
}

/**
 * Reduz fotos grandes para no máximo MAX_IMAGE_DIMENSION no lado maior (WebP). GIF fica
 * como está (perderia a animação). Se algo falhar ou não compensar, envia o original.
 */
async function shrinkImage(file: File): Promise<Blob> {
  if (file.type === 'image/gif' || typeof createImageBitmap === 'undefined') return file
  try {
    const bitmap = await createImageBitmap(file)
    const { width, height } = bitmap
    const scale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(width, height))
    if (scale === 1 && file.size <= SHRINK_ABOVE_BYTES) {
      bitmap.close()
      return file
    }
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(width * scale))
    canvas.height = Math.max(1, Math.round(height * scale))
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()

    const toBlob = (type: string) =>
      new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.85))
    const resized = scale < 1
    const webp = await toBlob('image/webp')
    // Reduzida: vale a versão menor em pixels. Só pesada demais: só se ficar mais leve.
    if (webp?.type === 'image/webp' && (resized || webp.size < file.size)) return webp
    // Navegador sem encoder WebP (devolve PNG): mantém o formato original.
    const fallbackType = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png'
    const other = await toBlob(fallbackType)
    if (other && (resized || other.size < file.size)) return other
    return file
  } catch {
    return file
  }
}
