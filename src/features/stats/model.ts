/*
 * Estatísticas de produtividade (tela Estatísticas, Pro). Funções puras (testadas),
 * calculadas no aparelho a partir das tarefas, das sessões de foco e das notas.
 */

type TaskLike = { kind: string; status: string; completedAt: Date | string | null; dueAt: Date | string | null }
type SessionLike = { minutes: number; endedAt: Date | string }
type NoteLike = { createdAt: Date | string; wordCount: number; deletedAt?: Date | string | null }

export type DayValue = { date: Date; value: number }

const toDate = (v: Date | string) => (v instanceof Date ? v : new Date(v))
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
const key = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)

/** Os últimos `n` dias (o mais antigo primeiro), terminando hoje. */
export function lastDays(n: number, now = new Date()): Date[] {
  const today = startOfDay(now)
  return Array.from({ length: n }, (_, i) => addDays(today, i - (n - 1)))
}

function completedTasks(tasks: TaskLike[]) {
  return tasks.filter((t) => t.kind === 'task' && t.completedAt)
}

function sumByDay<T>(items: T[], dateOf: (item: T) => Date, valueOf: (item: T) => number) {
  const map = new Map<string, number>()
  for (const item of items) {
    const k = key(dateOf(item))
    map.set(k, (map.get(k) ?? 0) + valueOf(item))
  }
  return map
}

/** Tarefas concluídas por dia nos últimos `days` dias. */
export function completedPerDay(tasks: TaskLike[], days: number, now = new Date()): DayValue[] {
  const map = sumByDay(completedTasks(tasks), (t) => toDate(t.completedAt!), () => 1)
  return lastDays(days, now).map((date) => ({ date, value: map.get(key(date)) ?? 0 }))
}

/** Minutos de foco por dia nos últimos `days` dias. */
export function focusPerDay(sessions: SessionLike[], days: number, now = new Date()): DayValue[] {
  const map = sumByDay(sessions, (s) => toDate(s.endedAt), (s) => s.minutes)
  return lastDays(days, now).map((date) => ({ date, value: map.get(key(date)) ?? 0 }))
}

/** Concluídas por dia da semana (0 = domingo) nas últimas `weeks` semanas. */
export function weekdayTotals(tasks: TaskLike[], weeks: number, now = new Date()): number[] {
  const from = addDays(startOfDay(now), -(weeks * 7 - 1))
  const totals = [0, 0, 0, 0, 0, 0, 0]
  for (const t of completedTasks(tasks)) {
    const d = toDate(t.completedAt!)
    if (d >= from && d <= now) totals[d.getDay()]++
  }
  return totals
}

export type HeatCell = { date: Date; value: number; level: 0 | 1 | 2 | 3 | 4; future: boolean }

/**
 * Grade das últimas `weeks` semanas (colunas de domingo a sábado), como um "mapa de
 * calor": o nível (0–4) é relativo ao melhor dia do período.
 */
export function activityGrid(tasks: TaskLike[], weeks: number, now = new Date()): HeatCell[][] {
  const today = startOfDay(now)
  const lastSunday = addDays(today, -today.getDay())
  const first = addDays(lastSunday, -(weeks - 1) * 7)
  const map = sumByDay(completedTasks(tasks), (t) => toDate(t.completedAt!), () => 1)
  const max = Math.max(0, ...Array.from({ length: weeks * 7 }, (_, i) => map.get(key(addDays(first, i))) ?? 0))
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const date = addDays(first, w * 7 + d)
      const value = map.get(key(date)) ?? 0
      const level = value === 0 || max === 0 ? 0 : (Math.min(4, Math.ceil((value / max) * 4)) as 1 | 2 | 3 | 4)
      return { date, value, level, future: date > today }
    })
  )
}

/** Sequência de dias seguidos com tarefa concluída (até hoje, ou ontem se hoje ainda não). */
export function streak(tasks: TaskLike[], now = new Date()): number {
  const days = new Set(completedTasks(tasks).map((t) => key(toDate(t.completedAt!))))
  let cursor = startOfDay(now)
  if (!days.has(key(cursor))) cursor = addDays(cursor, -1)
  let n = 0
  while (days.has(key(cursor))) {
    n++
    cursor = addDays(cursor, -1)
  }
  return n
}

export type Summary = {
  completedWeek: number
  completedPrevWeek: number
  focusWeek: number
  focusPrevWeek: number
  streak: number
  /** Concluídas no prazo (até o fim do dia do prazo), entre as com prazo, em 30 dias. */
  onTime: { done: number; total: number } | null
  notesMonth: number
  wordsMonth: number
}

export function summarize(tasks: TaskLike[], sessions: SessionLike[], notes: NoteLike[], now = new Date()): Summary {
  const today = startOfDay(now)
  const weekStart = addDays(today, -6)
  const prevStart = addDays(today, -13)
  const inRange = (d: Date, from: Date, to: Date) => d >= from && d < to
  const tomorrow = addDays(today, 1)

  const done = completedTasks(tasks)
  const completedWeek = done.filter((t) => inRange(toDate(t.completedAt!), weekStart, tomorrow)).length
  const completedPrevWeek = done.filter((t) => inRange(toDate(t.completedAt!), prevStart, weekStart)).length
  const focusIn = (from: Date, to: Date) =>
    sessions.filter((s) => inRange(toDate(s.endedAt), from, to)).reduce((sum, s) => sum + s.minutes, 0)

  const monthAgo = addDays(today, -29)
  const withDue = done.filter((t) => t.dueAt && inRange(toDate(t.completedAt!), monthAgo, tomorrow))
  const onTimeDone = withDue.filter((t) => toDate(t.completedAt!) < addDays(startOfDay(toDate(t.dueAt!)), 1)).length

  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
  const monthNotes = notes.filter((n) => !n.deletedAt && toDate(n.createdAt) >= monthStart)

  return {
    completedWeek,
    completedPrevWeek,
    focusWeek: focusIn(weekStart, tomorrow),
    focusPrevWeek: focusIn(prevStart, weekStart),
    streak: streak(tasks, now),
    onTime: withDue.length > 0 ? { done: onTimeDone, total: withDue.length } : null,
    notesMonth: monthNotes.length,
    wordsMonth: monthNotes.reduce((sum, n) => sum + n.wordCount, 0),
  }
}

/** Marcas "redondas" para o eixo (0, metade, máximo arredondado). */
export function niceMax(max: number): number {
  if (max <= 4) return Math.max(1, Math.ceil(max))
  const magnitude = 10 ** Math.floor(Math.log10(max))
  for (const step of [1, 2, 2.5, 5, 10]) {
    const candidate = step * magnitude
    if (candidate >= max) return candidate
  }
  return 10 * magnitude
}
