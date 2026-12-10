import 'server-only'

import { and, asc, desc, eq, gte, isNull, sql } from 'drizzle-orm'

import { db } from '@/server/db'
import { focusSessions, taskAutomations, taskColumns, tasks } from '@/server/db/schema'
import { actionSchema, triggerSchema, type Automation } from '../automations'
import type { Task, TaskColumn, TaskStatus } from '../types'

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

export function listTaskColumns(userId: string): Promise<TaskColumn[]> {
  return db
    .select()
    .from(taskColumns)
    .where(eq(taskColumns.userId, userId))
    .orderBy(asc(taskColumns.position), asc(taskColumns.createdAt))
}

export async function getColumnForUser(userId: string, id: string): Promise<TaskColumn | null> {
  const [column] = await db
    .select()
    .from(taskColumns)
    .where(and(eq(taskColumns.id, id), eq(taskColumns.userId, userId)))
    .limit(1)
  return column ?? null
}

/** Primeira coluna (pela ordem) de uma categoria; sem nenhuma, a primeira de todas. */
export async function defaultColumnFor(userId: string, category: TaskStatus): Promise<TaskColumn | null> {
  const columns = await listTaskColumns(userId)
  return columns.find((c) => c.category === category) ?? columns[0] ?? null
}

export const DEFAULT_COLUMNS = [
  { name: 'A fazer', color: 'gray', category: 'todo', position: 1 },
  { name: 'Em andamento', color: 'blue', category: 'doing', position: 2 },
  { name: 'Concluída', color: 'green', category: 'done', position: 3 },
] as const

/**
 * Garante as colunas padrão de quem ainda não tem nenhuma (primeira visita) e põe
 * numa coluna as tarefas que estão sem (ex.: a coluna foi apagada por fora).
 * Idempotente; o advisory lock evita duplicar em duas abas abrindo juntas.
 */
export async function ensureDefaultColumns(userId: string, newId: () => string) {
  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`)
    const [{ count }] = await tx
      .select({ count: sql<number>`count(*)`.mapWith(Number) })
      .from(taskColumns)
      .where(eq(taskColumns.userId, userId))
    if (count === 0) {
      await tx.insert(taskColumns).values(DEFAULT_COLUMNS.map((c) => ({ ...c, id: newId(), userId })))
    }
    await tx.execute(sql`
      update ${tasks} t set column_id = (
        select c.id from ${taskColumns} c
        where c.user_id = t.user_id
        order by (c.category = t.status) desc, c.position asc
        limit 1
      )
      where t.user_id = ${userId} and t.column_id is null
    `)
  })
}

export async function listAutomations(userId: string): Promise<Automation[]> {
  const rows = await db
    .select()
    .from(taskAutomations)
    .where(eq(taskAutomations.userId, userId))
    .orderBy(asc(taskAutomations.createdAt))
  // Ignora linhas que não batem com o formato atual (ex.: tipo antigo).
  return rows.flatMap((r) => {
    const trigger = triggerSchema.safeParse(r.trigger)
    const action = actionSchema.safeParse(r.action)
    return trigger.success && action.success
      ? [{ id: r.id, trigger: trigger.data, action: action.data, enabled: r.enabled }]
      : []
  })
}

export type FocusSession = { id: string; taskId: string | null; minutes: number; endedAt: Date }

/** Sessões de foco dos últimos `days` dias (para "tempo focado hoje/na semana"). */
export function listRecentFocusSessions(userId: string, days = 35): Promise<FocusSession[]> {
  return db
    .select({
      id: focusSessions.id,
      taskId: focusSessions.taskId,
      minutes: focusSessions.minutes,
      endedAt: focusSessions.endedAt,
    })
    .from(focusSessions)
    .where(
      and(
        eq(focusSessions.userId, userId),
        gte(focusSessions.endedAt, new Date(Date.now() - days * 86_400_000))
      )
    )
    .orderBy(desc(focusSessions.endedAt))
}
