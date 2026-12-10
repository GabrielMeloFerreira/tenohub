'use server'

import { and, eq } from 'drizzle-orm'

import { fail, ok, parseInput, type ActionResult } from '@/lib/action-result'
import { noteBelongsTo } from '@/features/notes/server/queries'
import { requireUser } from '@/server/auth'
import { db } from '@/server/db'
import { noteTags, tags } from '@/server/db/schema'
import { findTagByName, tagBelongsTo } from './queries'
import {
  addTagToNoteSchema,
  removeTagFromNoteSchema,
  renameTagSchema,
  tagIdSchema,
  type AddTagToNoteInput,
  type RemoveTagFromNoteInput,
  type RenameTagInput,
  type TagIdInput,
} from './schema'

const NOTE_NOT_FOUND = 'Nota não encontrada.'
const TAG_NOT_FOUND = 'Tag não encontrada.'
const DUPLICATE_NAME = 'Já existe uma tag com esse nome.'

/** Código do Postgres para violação de índice único. */
function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    ((error as { code?: string }).code === '23505' ||
      (error as { cause?: { code?: string } }).cause?.code === '23505')
  )
}

/**
 * Garante a tag (por nome, única por usuário sem diferenciar maiúsculas) e associa à
 * nota. O tagId do cliente só é usado se a tag ainda não existir; a resposta traz o id
 * final para o cliente corrigir o cache quando outro dispositivo criou a tag antes.
 */
export async function addTagToNote(
  input: AddTagToNoteInput
): Promise<ActionResult<{ tagId: string; name: string }>> {
  const user = await requireUser()
  const parsed = parseInput(addTagToNoteSchema, input)
  if (!parsed.success) return parsed.failure
  const data = parsed.data

  if (!(await noteBelongsTo(user.id, data.noteId))) return fail('not_found', NOTE_NOT_FOUND)

  // Sem target: ignora conflito tanto no id quanto no índice (user_id, lower(name)).
  // Duas abas criando a mesma tag ao mesmo tempo não geram erro.
  await db
    .insert(tags)
    .values({ id: data.tagId, userId: user.id, name: data.name })
    .onConflictDoNothing()

  const tag = await findTagByName(user.id, data.name)
  if (!tag) return fail('not_found', TAG_NOT_FOUND)

  await db.insert(noteTags).values({ noteId: data.noteId, tagId: tag.id }).onConflictDoNothing()

  return ok({ tagId: tag.id, name: tag.name })
}

export async function removeTagFromNote(input: RemoveTagFromNoteInput): Promise<ActionResult> {
  const user = await requireUser()
  const parsed = parseInput(removeTagFromNoteSchema, input)
  if (!parsed.success) return parsed.failure
  const data = parsed.data

  if (!(await noteBelongsTo(user.id, data.noteId))) return fail('not_found', NOTE_NOT_FOUND)
  if (!(await tagBelongsTo(user.id, data.tagId))) return ok() // já não existe

  await db
    .delete(noteTags)
    .where(and(eq(noteTags.noteId, data.noteId), eq(noteTags.tagId, data.tagId)))
  return ok()
}

export async function renameTag(input: RenameTagInput): Promise<ActionResult> {
  const user = await requireUser()
  const parsed = parseInput(renameTagSchema, input)
  if (!parsed.success) return parsed.failure
  const { id, name } = parsed.data

  const existing = await findTagByName(user.id, name)
  if (existing && existing.id !== id) return fail('invalid', DUPLICATE_NAME)

  try {
    const [row] = await db
      .update(tags)
      .set({ name })
      .where(and(eq(tags.id, id), eq(tags.userId, user.id)))
      .returning({ id: tags.id })
    return row ? ok() : fail('not_found', TAG_NOT_FOUND)
  } catch (error) {
    if (isUniqueViolation(error)) return fail('invalid', DUPLICATE_NAME)
    throw error
  }
}

/** Apaga a tag e, por cascata, os vínculos dela com as notas. */
export async function deleteTag(input: TagIdInput): Promise<ActionResult> {
  const user = await requireUser()
  const parsed = parseInput(tagIdSchema, input)
  if (!parsed.success) return parsed.failure

  await db.delete(tags).where(and(eq(tags.id, parsed.data.id), eq(tags.userId, user.id)))
  return ok()
}
