'use server'

import { and, eq, inArray, isNull, sql } from 'drizzle-orm'

import { fail, ok, parseInput, type ActionResult } from '@/lib/action-result'
import { requireUser } from '@/server/auth'
import { db } from '@/server/db'
import { folders } from '@/server/db/schema'
import {
  createFolderSchema,
  folderIdSchema,
  reorderFoldersSchema,
  updateFolderSchema,
  type CreateFolderInput,
  type FolderIdInput,
  type ReorderFoldersInput,
  type UpdateFolderInput,
} from './schema'

const FOLDER_NOT_FOUND = 'Pasta não encontrada.'

export async function createFolder(input: CreateFolderInput): Promise<ActionResult> {
  const user = await requireUser()
  const parsed = parseInput(createFolderSchema, input)
  if (!parsed.success) return parsed.failure
  const { id, name, color } = parsed.data

  // Nova pasta vai para o fim da lista.
  await db
    .insert(folders)
    .values({
      id,
      userId: user.id,
      name,
      color,
      position: sql`(select coalesce(max(${folders.position}) + 1, 0) from ${folders} where ${folders.userId} = ${user.id})`,
    })
    .onConflictDoNothing({ target: folders.id })

  return ok()
}

export async function updateFolder(input: UpdateFolderInput): Promise<ActionResult> {
  const user = await requireUser()
  const parsed = parseInput(updateFolderSchema, input)
  if (!parsed.success) return parsed.failure
  const { id, name, color } = parsed.data

  const [row] = await db
    .update(folders)
    .set({ name, color })
    .where(and(eq(folders.id, id), eq(folders.userId, user.id), isNull(folders.deletedAt)))
    .returning({ id: folders.id })

  return row ? ok() : fail('not_found', FOLDER_NOT_FOUND)
}

/** Grava a nova ordem: a posição de cada pasta é o índice dela em `ids`. */
export async function reorderFolders(input: ReorderFoldersInput): Promise<ActionResult> {
  const user = await requireUser()
  const parsed = parseInput(reorderFoldersSchema, input)
  if (!parsed.success) return parsed.failure
  const { ids } = parsed.data
  if (ids.length === 0) return ok()

  const cases = sql.join(
    ids.map((id, i) => sql`when ${id}::uuid then ${i}::integer`),
    sql` `
  )
  await db
    .update(folders)
    .set({ position: sql`case ${folders.id} ${cases} else ${folders.position} end` })
    .where(and(eq(folders.userId, user.id), inArray(folders.id, ids)))

  return ok()
}

/**
 * Exclui a pasta de vez. As notas dela não são apagadas: a FK `notes.folder_id` tem
 * ON DELETE SET NULL, então elas voltam para "sem pasta" no mesmo comando.
 */
export async function deleteFolder(input: FolderIdInput): Promise<ActionResult> {
  const user = await requireUser()
  const parsed = parseInput(folderIdSchema, input)
  if (!parsed.success) return parsed.failure

  await db
    .delete(folders)
    .where(and(eq(folders.id, parsed.data.id), eq(folders.userId, user.id)))
  return ok()
}
