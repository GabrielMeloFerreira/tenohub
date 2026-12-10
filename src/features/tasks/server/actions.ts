'use server'

import { and, eq, isNull } from 'drizzle-orm'

import { fail, ok, parseInput, type ActionResult } from '@/lib/action-result'
import { noteBelongsTo } from '@/features/notes/server/queries'
import { requireUser } from '@/server/auth'
import { db } from '@/server/db'
import { tasks } from '@/server/db/schema'
import { getTaskForUser } from './queries'
import {
  createTaskSchema,
  taskIdSchema,
  updateTaskSchema,
  type CreateTaskInput,
  type TaskIdInput,
  type UpdateTaskInput,
} from './schema'

const TASK_NOT_FOUND = 'Tarefa não encontrada.'
const NOTE_NOT_FOUND = 'Nota não encontrada.'

export async function createTask(input: CreateTaskInput): Promise<ActionResult> {
  const user = await requireUser()
  const parsed = parseInput(createTaskSchema, input)
  if (!parsed.success) return parsed.failure
  const data = parsed.data

  if (data.noteId && !(await noteBelongsTo(user.id, data.noteId))) {
    return fail('not_found', NOTE_NOT_FOUND)
  }

  // Idempotente (id do cliente), como as notas.
  await db
    .insert(tasks)
    .values({
      ...data,
      userId: user.id,
      completedAt: data.status === 'done' ? new Date() : null,
    })
    .onConflictDoNothing({ target: tasks.id })
  return ok()
}

export async function updateTask(input: UpdateTaskInput): Promise<ActionResult> {
  const user = await requireUser()
  const parsed = parseInput(updateTaskSchema, input)
  if (!parsed.success) return parsed.failure
  const { id, ...patch } = parsed.data

  const current = await getTaskForUser(user.id, id)
  if (!current) return fail('not_found', TASK_NOT_FOUND)

  // Com só uma das datas no patch, confere a ordem contra a que já está salva.
  const startAt = patch.startAt !== undefined ? patch.startAt : current.startAt
  const dueAt = patch.dueAt !== undefined ? patch.dueAt : current.dueAt
  if (startAt && dueAt && startAt.getTime() > dueAt.getTime()) {
    return fail('invalid', 'O início precisa ser antes do prazo.')
  }

  if (patch.noteId && !(await noteBelongsTo(user.id, patch.noteId))) {
    return fail('not_found', NOTE_NOT_FOUND)
  }

  // Concluída guarda quando foi concluída; reaberta, limpa.
  let completedAt: Date | null | undefined
  if (patch.status && patch.status !== current.status) {
    completedAt = patch.status === 'done' ? new Date() : null
  }

  await db
    .update(tasks)
    .set({ ...patch, completedAt, updatedAt: new Date() })
    .where(and(eq(tasks.id, id), eq(tasks.userId, user.id), isNull(tasks.deletedAt)))

  return ok()
}

/** Soft delete, como as notas (deleted_at). Idempotente. */
export async function deleteTask(input: TaskIdInput): Promise<ActionResult> {
  const user = await requireUser()
  const parsed = parseInput(taskIdSchema, input)
  if (!parsed.success) return parsed.failure

  await db
    .update(tasks)
    .set({ deletedAt: new Date() })
    .where(and(eq(tasks.id, parsed.data.id), eq(tasks.userId, user.id), isNull(tasks.deletedAt)))
  return ok()
}
