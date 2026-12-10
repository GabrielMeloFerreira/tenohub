'use server'

import { and, eq, isNull } from 'drizzle-orm'

import { fail, ok, parseInput, type ActionResult } from '@/lib/action-result'
import { noteBelongsTo } from '@/features/notes/server/queries'
import { requireUser } from '@/server/auth'
import { db } from '@/server/db'
import { tasks } from '@/server/db/schema'
import {
  createTaskSchema,
  taskIdSchema,
  updateTaskSchema,
  type CreateTaskInput,
  type TaskIdInput,
  type UpdateTaskInput,
} from './schema'

const TASK_NOT_FOUND = 'Tarefa não encontrada.'

export async function createTask(input: CreateTaskInput): Promise<ActionResult> {
  const user = await requireUser()
  const parsed = parseInput(createTaskSchema, input)
  if (!parsed.success) return parsed.failure
  const { id, title, dueAt, noteId } = parsed.data

  if (noteId && !(await noteBelongsTo(user.id, noteId))) {
    return fail('not_found', 'Nota não encontrada.')
  }

  // Idempotente (id do cliente), como as notas.
  await db
    .insert(tasks)
    .values({ id, userId: user.id, title, dueAt, noteId })
    .onConflictDoNothing({ target: tasks.id })
  return ok()
}

export async function updateTask(input: UpdateTaskInput): Promise<ActionResult> {
  const user = await requireUser()
  const parsed = parseInput(updateTaskSchema, input)
  if (!parsed.success) return parsed.failure
  const { id, title, isDone, dueAt } = parsed.data

  const [row] = await db
    .update(tasks)
    .set({ title, isDone, dueAt })
    .where(and(eq(tasks.id, id), eq(tasks.userId, user.id), isNull(tasks.deletedAt)))
    .returning({ id: tasks.id })

  return row ? ok() : fail('not_found', TASK_NOT_FOUND)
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
