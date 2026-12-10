/*
 * Datas das tarefas. O prazo é um dia (sem hora): é gravado ao meio-dia local para que
 * mudanças de fuso/horário de verão não empurrem a tarefa para o dia vizinho.
 */

const MONTHS_SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
export const MONTHS_LONG = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
]
export const WEEKDAYS_SHORT = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']

function pad(n: number) {
  return String(n).padStart(2, '0')
}

export function toDate(value: Date | string): Date {
  return value instanceof Date ? value : new Date(value)
}

/** Date → "AAAA-MM-DD" (valor do <input type="date">), no fuso local. */
export function toDateInputValue(value: Date | string | null | undefined): string {
  if (!value) return ''
  const d = toDate(value)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** "AAAA-MM-DD" → Date ao meio-dia local. Vazio ou inválido → null. */
export function fromDateInputValue(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null
  const [, y, m, d] = match
  const date = new Date(Number(y), Number(m) - 1, Number(d), 12)
  return Number.isNaN(date.getTime()) ? null : date
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, 12)
}

/** Domingo da semana da data, ao meio-dia. */
export function startOfWeek(date: Date): Date {
  return addDays(date, -date.getDay())
}

export function atNoon(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12)
}

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

export function isSameDay(a: Date | string, b: Date | string): boolean {
  return toDateInputValue(a) === toDateInputValue(b)
}

/** Dias de `from` até `to` (negativo se `to` já passou). Conta dias de calendário. */
export function dayDiff(from: Date, to: Date | string): number {
  const ms = startOfDay(toDate(to)).getTime() - startOfDay(from).getTime()
  return Math.round(ms / 86_400_000)
}

/** "Hoje", "Amanhã", "Ontem", "qua", "15 dez", "15 dez 2027". */
export function formatDue(value: Date | string, now = new Date()): string {
  const d = toDate(value)
  const diff = dayDiff(now, d)
  if (diff === 0) return 'Hoje'
  if (diff === 1) return 'Amanhã'
  if (diff === -1) return 'Ontem'
  if (diff > 1 && diff < 7) return WEEKDAYS_SHORT[d.getDay()]
  const base = `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`
  return d.getFullYear() === now.getFullYear() ? base : `${base} ${d.getFullYear()}`
}

export type TaskGroupKey = 'overdue' | 'today' | 'upcoming' | 'someday' | 'done'

export function taskGroup(
  task: { status: string; dueAt: Date | string | null },
  now = new Date()
): TaskGroupKey {
  if (task.status === 'done') return 'done'
  if (!task.dueAt) return 'someday'
  const diff = dayDiff(now, task.dueAt)
  if (diff < 0) return 'overdue'
  if (diff === 0) return 'today'
  return 'upcoming'
}

/** As 6 semanas (42 dias) que a grade do mês mostra, começando no domingo. */
export function monthGrid(year: number, month: number): Date[] {
  const first = new Date(year, month, 1, 12)
  const start = new Date(year, month, 1 - first.getDay(), 12)
  return Array.from(
    { length: 42 },
    (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i, 12)
  )
}
