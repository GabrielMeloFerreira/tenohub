'use server'

import { and, count, desc, eq, gte, lt } from 'drizzle-orm'
import type { JSONContent } from '@tiptap/react'
import { z } from 'zod'

import { fail, ok, parseInput, type ActionResult } from '@/lib/action-result'
import { requireUser } from '@/server/auth'
import { db } from '@/server/db'
import { notes, noteVersions } from '@/server/db/schema'
import { getPlan } from '@/server/plan'
import { newId } from '@/lib/id'
import { countWords, extractPlainText, titleFromDoc } from '../utils'
import { historyDays, type NoteVersionSummary } from '../versions'
import { contentSchema } from './schema'
import { snapshotNote } from './snapshot'

/*
 * Histórico de versões (tela "Histórico de versões" da nota). Grátis vê 7 dias; Pro, 1 ano.
 * Restaurar é feito no editor (vira uma edição normal, com sincronização e conflito);
 * antes, `saveVersionNow` guarda o estado atual para não perder nada.
 */

const noteRef = z.object({ noteId: z.uuid() })
const versionRef = z.object({ noteId: z.uuid(), versionId: z.uuid() })

async function windowStart(user: Awaited<ReturnType<typeof requireUser>>) {
  const isPro = (await getPlan(user)).tier === 'pro'
  return { isPro, since: new Date(Date.now() - historyDays(isPro) * 86_400_000) }
}

async function ownsNote(userId: string, noteId: string) {
  const [row] = await db
    .select({ id: notes.id })
    .from(notes)
    .where(and(eq(notes.id, noteId), eq(notes.userId, userId)))
    .limit(1)
  return Boolean(row)
}

export async function listNoteVersions(
  input: z.input<typeof noteRef>
): Promise<ActionResult<{ versions: NoteVersionSummary[]; olderHidden: number; isPro: boolean }>> {
  const user = await requireUser()
  const parsed = parseInput(noteRef, input)
  if (!parsed.success) return parsed.failure
  const { noteId } = parsed.data
  if (!(await ownsNote(user.id, noteId))) return fail('not_found', 'Nota não encontrada.')

  const { isPro, since } = await windowStart(user)
  const mine = and(eq(noteVersions.noteId, noteId), eq(noteVersions.userId, user.id))
  const [versions, [{ n: olderHidden }]] = await Promise.all([
    db
      .select({
        id: noteVersions.id,
        title: noteVersions.title,
        wordCount: noteVersions.wordCount,
        createdAt: noteVersions.createdAt,
      })
      .from(noteVersions)
      .where(and(mine, gte(noteVersions.createdAt, since)))
      .orderBy(desc(noteVersions.createdAt))
      .limit(200),
    db
      .select({ n: count() })
      .from(noteVersions)
      .where(and(mine, lt(noteVersions.createdAt, since))),
  ])
  return ok({ versions, olderHidden, isPro })
}

export async function getNoteVersion(
  input: z.input<typeof versionRef>
): Promise<ActionResult<{ content: JSONContent; createdAt: Date }>> {
  const user = await requireUser()
  const parsed = parseInput(versionRef, input)
  if (!parsed.success) return parsed.failure
  const { since } = await windowStart(user)
  const [row] = await db
    .select({ content: noteVersions.content, createdAt: noteVersions.createdAt })
    .from(noteVersions)
    .where(
      and(
        eq(noteVersions.id, parsed.data.versionId),
        eq(noteVersions.noteId, parsed.data.noteId),
        eq(noteVersions.userId, user.id),
        gte(noteVersions.createdAt, since)
      )
    )
    .limit(1)
  if (!row) return fail('not_found', 'Versão não encontrada.')
  return ok(row)
}

const saveNowSchema = z.object({ noteId: z.uuid(), content: contentSchema.optional() })

/**
 * Guarda o estado atual agora (antes de restaurar uma versão antiga). Com `content`, guarda
 * o que está no editor (pode ter edições ainda não sincronizadas); sem, o do servidor.
 */
export async function saveVersionNow(input: z.input<typeof saveNowSchema>): Promise<ActionResult> {
  const user = await requireUser()
  const parsed = parseInput(saveNowSchema, input)
  if (!parsed.success) return parsed.failure
  const { noteId, content } = parsed.data
  if (!(await ownsNote(user.id, noteId))) return fail('not_found', 'Nota não encontrada.')
  if (!content) {
    await snapshotNote(user.id, noteId, { force: true })
    return ok()
  }
  const plainText = extractPlainText(content)
  await db.insert(noteVersions).values({
    id: newId(),
    noteId,
    userId: user.id,
    title: titleFromDoc(content),
    content,
    wordCount: countWords(plainText),
  })
  return ok()
}
