import { dayDiff, toDate } from './dates'
import type { Task, TaskStatus } from './types'

/** Colunas do quadro, na ordem. */
export const STATUS_META: Record<TaskStatus, { label: string; dot: string }> = {
  todo: { label: 'A fazer', dot: 'bg-muted-foreground/60' },
  doing: { label: 'Em andamento', dot: 'bg-sky-500' },
  done: { label: 'Concluída', dot: 'bg-emerald-500' },
}
export const STATUS_ORDER: TaskStatus[] = ['todo', 'doing', 'done']

export const PRIORITY_META = [
  { value: 0, label: 'Sem prioridade', short: 'Nenhuma', text: 'text-muted-foreground', bg: '' },
  { value: 1, label: 'Baixa', short: 'Baixa', text: 'text-sky-500', bg: 'bg-sky-500' },
  { value: 2, label: 'Média', short: 'Média', text: 'text-amber-500', bg: 'bg-amber-500' },
  { value: 3, label: 'Alta', short: 'Alta', text: 'text-orange-500', bg: 'bg-orange-500' },
  { value: 4, label: 'Urgente', short: 'Urgente', text: 'text-red-500', bg: 'bg-red-500' },
] as const

export function priorityMeta(priority: number) {
  return PRIORITY_META[Math.min(Math.max(priority, 0), 4)]
}

export const isDone = (task: Pick<Task, 'status'>) => task.status === 'done'

export function isOverdue(task: Pick<Task, 'status' | 'dueAt'>, now = new Date()) {
  return !isDone(task) && task.dueAt !== null && dayDiff(now, task.dueAt) < 0
}

/** Ordem do quadro: sortOrder, depois criação. */
export function byBoardOrder(a: Task, b: Task) {
  return a.sortOrder - b.sortOrder || toDate(a.createdAt).getTime() - toDate(b.createdAt).getTime()
}

/**
 * Posição para inserir entre dois vizinhos (ordem fracionária: mover uma tarefa não
 * renumera as outras, então é uma escrita só).
 */
export function orderBetween(before: number | undefined, after: number | undefined): number {
  if (before === undefined && after === undefined) return Date.now() / 1000
  if (before === undefined) return after! - 1
  if (after === undefined) return before + 1
  return (before + after) / 2
}

/** Fim da lista: maior ordem + 1 (nova tarefa entra por último). */
export function orderAtEnd(tasks: Pick<Task, 'sortOrder'>[]): number {
  return tasks.length === 0 ? Date.now() / 1000 : Math.max(...tasks.map((t) => t.sortOrder)) + 1
}

/** Intervalo no cronograma: início→prazo; com uma data só, um dia. */
export function taskRange(task: Pick<Task, 'startAt' | 'dueAt'>): { start: Date; end: Date } | null {
  const start = task.startAt ?? task.dueAt
  const end = task.dueAt ?? task.startAt
  if (!start || !end) return null
  return { start: toDate(start), end: toDate(end) }
}

/**
 * Sequência de dias seguidos com pelo menos uma tarefa concluída, terminando hoje (ou
 * ontem, se hoje ainda não teve nenhuma — a sequência só quebra amanhã).
 */
export function completionStreak(tasks: Pick<Task, 'completedAt'>[], now = new Date()): number {
  const days = new Set(
    tasks.filter((t) => t.completedAt).map((t) => dayKey(toDate(t.completedAt!)))
  )
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12)
  if (!days.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1)
  let streak = 0
  while (days.has(dayKey(cursor))) {
    streak++
    cursor.setDate(cursor.getDate() - 1)
  }
  return streak
}

function dayKey(d: Date) {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
}
