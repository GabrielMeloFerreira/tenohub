import 'server-only'

import { and, asc, eq, isNull, sql } from 'drizzle-orm'

import { db } from '@/server/db'
import { tasks } from '@/server/db/schema'
import type { Task } from '../types'

/** Tarefas ativas, na ordem do quadro (cada visão reordena como precisa). */
export function listTasks(userId: string): Promise<Task[]> {
  return db
    .select()
    .from(tasks)
    .where(and(eq(tasks.userId, userId), isNull(tasks.deletedAt)))
    .orderBy(asc(tasks.sortOrder), sql`${tasks.dueAt} asc nulls last`, asc(tasks.createdAt))
}

export async function getTaskForUser(userId: string, id: string): Promise<Task | null> {
  const [task] = await db
    .select()
    .from(tasks)
    .where(and(eq(tasks.id, id), eq(tasks.userId, userId), isNull(tasks.deletedAt)))
    .limit(1)
  return task ?? null
}
