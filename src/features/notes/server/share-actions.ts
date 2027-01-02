'use server'

import { and, eq, sql } from 'drizzle-orm'
import { cookies } from 'next/headers'
import { z } from 'zod'

import { fail, ok, parseInput, type ActionResult } from '@/lib/action-result'
import { requireUser } from '@/server/auth'
import { db } from '@/server/db'
import { notes, shareSettings } from '@/server/db/schema'
import { hashPassword, verifyPassword } from '@/server/password'
import { getPlan } from '@/server/plan'
import { getSharedNote } from './queries'
import { SHARE_TOKEN_RE } from './schema'
import { SHARE_COOKIE_DAYS, shareCookieName, shareCookieValue } from './share-access'

/*
 * Opções Pro do link compartilhado: senha e validade. A senha nunca volta ao cliente
 * (só "tem senha"). `unlockSharedNote` é chamada pela página pública, sem login.
 */

const MAX_FAILED = 10
const LOCK_MINUTES = 15

const noteRef = z.object({ noteId: z.uuid() })
const optionsSchema = z.object({
  noteId: z.uuid(),
  /** Texto: nova senha; null: tirar a senha; ausente: manter. */
  password: z
    .string()
    .min(4, 'A senha precisa de pelo menos 4 caracteres.')
    .max(128, 'Senha longa demais.')
    .nullable()
    .optional(),
  /** Até quando o link abre (null: sem validade). */
  expiresAt: z.coerce.date().nullable().optional(),
})
const unlockSchema = z.object({
  token: z.string().regex(SHARE_TOKEN_RE),
  password: z.string().min(1, 'Digite a senha.').max(128),
})

export type ShareOptions = { hasPassword: boolean; expiresAt: Date | null }

async function ownNote(userId: string, noteId: string) {
  const [row] = await db
    .select({ id: notes.id })
    .from(notes)
    .where(and(eq(notes.id, noteId), eq(notes.userId, userId)))
    .limit(1)
  return Boolean(row)
}

export async function getShareOptions(input: z.input<typeof noteRef>): Promise<ActionResult<ShareOptions>> {
  const user = await requireUser()
  const parsed = parseInput(noteRef, input)
  if (!parsed.success) return parsed.failure
  const [row] = await db
    .select({ passwordHash: shareSettings.passwordHash, expiresAt: shareSettings.expiresAt })
    .from(shareSettings)
    .where(and(eq(shareSettings.noteId, parsed.data.noteId), eq(shareSettings.userId, user.id)))
    .limit(1)
  return ok({ hasPassword: Boolean(row?.passwordHash), expiresAt: row?.expiresAt ?? null })
}

export async function setShareOptions(input: z.input<typeof optionsSchema>): Promise<ActionResult<ShareOptions>> {
  const user = await requireUser()
  const parsed = parseInput(optionsSchema, input)
  if (!parsed.success) return parsed.failure
  const { noteId, password, expiresAt } = parsed.data
  if ((await getPlan(user)).tier !== 'pro') {
    return fail('forbidden', 'Senha e validade do link são recursos Pro.')
  }
  if (!(await ownNote(user.id, noteId))) return fail('not_found', 'Nota não encontrada.')
  if (expiresAt && expiresAt.getTime() <= Date.now()) return fail('invalid', 'Escolha uma data no futuro.')

  const patch: Partial<typeof shareSettings.$inferInsert> = { updatedAt: new Date() }
  if (password !== undefined) {
    patch.passwordHash = password === null ? null : await hashPassword(password)
    patch.failedAttempts = 0
    patch.lockedUntil = null
  }
  if (expiresAt !== undefined) patch.expiresAt = expiresAt

  const [row] = await db
    .insert(shareSettings)
    .values({ noteId, userId: user.id, ...patch })
    .onConflictDoUpdate({ target: shareSettings.noteId, set: patch })
    .returning({ passwordHash: shareSettings.passwordHash, expiresAt: shareSettings.expiresAt })
  return ok({ hasPassword: Boolean(row.passwordHash), expiresAt: row.expiresAt })
}

/** Página pública: confere a senha e libera o link neste navegador. */
export async function unlockSharedNote(input: z.input<typeof unlockSchema>): Promise<ActionResult> {
  const parsed = parseInput(unlockSchema, input)
  if (!parsed.success) return parsed.failure
  const { token, password } = parsed.data

  const note = await getSharedNote(token)
  if (!note || !note.passwordHash) return fail('not_found', 'Link não encontrado.')
  if (note.expiresAt && note.expiresAt.getTime() <= Date.now()) return fail('not_found', 'Este link expirou.')

  const [settings] = await db
    .select({ lockedUntil: shareSettings.lockedUntil })
    .from(shareSettings)
    .where(eq(shareSettings.noteId, note.id))
    .limit(1)
  if (settings?.lockedUntil && settings.lockedUntil.getTime() > Date.now()) {
    return fail('forbidden', `Muitas tentativas erradas. Tente de novo em ${LOCK_MINUTES} minutos.`)
  }

  if (!(await verifyPassword(password, note.passwordHash))) {
    await db
      .update(shareSettings)
      .set({
        failedAttempts: sql`${shareSettings.failedAttempts} + 1`,
        lockedUntil: sql`case when ${shareSettings.failedAttempts} + 1 >= ${MAX_FAILED}
          then now() + make_interval(mins => ${LOCK_MINUTES}) else null end`,
      })
      .where(eq(shareSettings.noteId, note.id))
    // Depois de travar, recomeça a contagem quando destravar.
    await db
      .update(shareSettings)
      .set({ failedAttempts: 0 })
      .where(and(eq(shareSettings.noteId, note.id), sql`${shareSettings.failedAttempts} >= ${MAX_FAILED}`))
    return fail('forbidden', 'Senha incorreta.')
  }

  await db.update(shareSettings).set({ failedAttempts: 0, lockedUntil: null }).where(eq(shareSettings.noteId, note.id))
  const maxAge = note.expiresAt
    ? Math.max(60, Math.min(SHARE_COOKIE_DAYS * 86_400, Math.floor((note.expiresAt.getTime() - Date.now()) / 1000)))
    : SHARE_COOKIE_DAYS * 86_400
  ;(await cookies()).set(shareCookieName(token), shareCookieValue(token, note.passwordHash), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: `/s/${token}`,
    maxAge,
  })
  return ok()
}
