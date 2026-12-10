import 'server-only'

import { and, asc, eq, isNull, sql } from 'drizzle-orm'

import { db } from '@/server/db'
import { tasks } from '@/server/db/schema'
import type { Task } from '../types'

/** Tarefas ativas: pendentes primeiro, depois por prazo (sem prazo no fim). */
export function listTasks(userId: string): Promise<Task[]> {
  return db
    .select()
    .from(tasks)
    .where(and(eq(tasks.userId, userId), isNull(tasks.deletedAt)))
    .orderBy(asc(tasks.isDone), sql`${tasks.dueAt} asc nulls last`, asc(tasks.createdAt))
}
