import { nextOccurrence, type Recurrence } from './recurrence'
import type { Task } from './types'

/*
 * Calendário .ics (RFC 5545) para assinar no Google Agenda, Apple Calendário ou Outlook:
 * eventos (com hora ou dia inteiro) e tarefas abertas com prazo (no dia do prazo).
 * Repetições viram RRULE/EXDATE. Função pura (testada).
 *
 * Fuso: horários saem no fuso de quem criou o link. Para calcular as repetições nesse
 * fuso, as datas viram "horário de parede" (um Date no fuso local do servidor com os
 * mesmos números) e voltam a texto sem passar pelo fuso do servidor.
 */

type Item = Pick<
  Task,
  | 'id'
  | 'kind'
  | 'title'
  | 'description'
  | 'location'
  | 'allDay'
  | 'startAt'
  | 'dueAt'
  | 'remindAt'
  | 'status'
  | 'recurrence'
  | 'updatedAt'
>

const pad = (n: number, size = 2) => String(n).padStart(size, '0')
const toDate = (v: Date | string) => (v instanceof Date ? v : new Date(v))

/** Números do relógio no fuso `tz`. */
export function zonedParts(date: Date, tz: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(date)
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value)
  return { y: get('year'), m: get('month'), d: get('day'), h: get('hour') % 24, mi: get('minute'), s: get('second') }
}

/** Horário de parede (no fuso `tz`) como Date local do servidor. */
function wall(date: Date, tz: string) {
  const p = zonedParts(date, tz)
  return new Date(p.y, p.m - 1, p.d, p.h, p.mi, p.s)
}

/** Horário de parede no fuso `tz` → instante (UTC). */
export function zonedToUtc(w: Date, tz: string): Date {
  const guess = Date.UTC(w.getFullYear(), w.getMonth(), w.getDate(), w.getHours(), w.getMinutes(), w.getSeconds())
  let t = guess
  for (let i = 0; i < 2; i++) {
    const p = zonedParts(new Date(t), tz)
    const shown = Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s)
    t += guess - shown
  }
  return new Date(t)
}

const fmtDate = (w: Date) => `${w.getFullYear()}${pad(w.getMonth() + 1)}${pad(w.getDate())}`
const fmtLocal = (w: Date) => `${fmtDate(w)}T${pad(w.getHours())}${pad(w.getMinutes())}${pad(w.getSeconds())}`
const fmtUtc = (d: Date) =>
  `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`
const addDays = (w: Date, n: number) => new Date(w.getFullYear(), w.getMonth(), w.getDate() + n, w.getHours(), w.getMinutes(), w.getSeconds())

export function escapeText(text: string) {
  return text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
}

/** Dobra linhas em 75 bytes (UTF-8), como pede a RFC. */
export function foldLine(line: string): string {
  const enc = new TextEncoder()
  if (enc.encode(line).length <= 75) return line
  const out: string[] = []
  let current = ''
  let bytes = 0
  for (const ch of line) {
    const size = enc.encode(ch).length
    const limit = out.length === 0 ? 75 : 74 // as continuações começam com um espaço
    if (bytes + size > limit) {
      out.push(current)
      current = ''
      bytes = 0
    }
    current += ch
    bytes += size
  }
  out.push(current)
  return out.join('\r\n ')
}

const BYDAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']

/** Dia do mês: até 28 é direto; 29–31 pega o último que existir (como o app faz). */
function monthDay(day: number) {
  if (day <= 28) return `BYMONTHDAY=${day}`
  const days = Array.from({ length: day - 27 }, (_, i) => 28 + i).join(',')
  return `BYMONTHDAY=${days};BYSETPOS=-1`
}

function rrule(rule: Recurrence, first: Date, allDay: boolean, tz: string): string {
  const parts = [`FREQ=${rule.freq.toUpperCase()}`]
  const interval = Math.max(1, Math.floor(rule.interval) || 1)
  if (interval > 1) parts.push(`INTERVAL=${interval}`)
  if (rule.freq === 'weekly') {
    const days = rule.weekdays?.length ? [...new Set(rule.weekdays)].sort((a, b) => a - b) : [first.getDay()]
    parts.push(`BYDAY=${days.map((d) => BYDAY[d]).join(',')}`, 'WKST=SU')
  }
  if (rule.freq === 'monthly') parts.push(monthDay(rule.day ?? first.getDate()))
  if (rule.freq === 'yearly') parts.push(`BYMONTH=${first.getMonth() + 1}`, monthDay(rule.day ?? first.getDate()))
  if (rule.count != null) parts.push(`COUNT=${rule.count}`)
  else if (rule.until) {
    const [y, m, d] = rule.until.split('-').map(Number)
    const end = new Date(y, m - 1, d, 23, 59, 59)
    parts.push(`UNTIL=${allDay ? fmtDate(end) : fmtUtc(zonedToUtc(end, tz))}`)
  }
  return `RRULE:${parts.join(';')}`
}

function vevent(item: Item, tz: string, now: Date): string[] | null {
  const isEvent = item.kind === 'event'
  const startRaw = isEvent ? item.startAt : item.dueAt
  if (!startRaw) return null
  if (!isEvent && item.status === 'done') return null
  const allDay = isEvent ? item.allDay : true

  let start = wall(toDate(startRaw), tz)
  const endRaw = isEvent ? item.dueAt : null
  let end = endRaw ? wall(toDate(endRaw), tz) : allDay ? start : new Date(start.getTime() + 60 * 60_000)
  if (end.getTime() < start.getTime()) end = start

  // Repetição: o DTSTART precisa ser a primeira ocorrência de verdade.
  const rule = item.recurrence
  if (rule) {
    const first = nextOccurrence(start, rule, new Date(start.getTime() - 1))
    if (!first) return null
    const shift = first.getTime() - start.getTime()
    start = first
    end = new Date(end.getTime() + shift)
  }

  const lines = ['BEGIN:VEVENT', `UID:${item.id}@tenohub`, `DTSTAMP:${fmtUtc(toDate(item.updatedAt ?? now))}`]
  if (allDay) {
    lines.push(`DTSTART;VALUE=DATE:${fmtDate(start)}`, `DTEND;VALUE=DATE:${fmtDate(addDays(end, 1))}`)
  } else if (rule) {
    // Com repetição, o fuso vai junto (mantém 9h depois do horário de verão).
    lines.push(`DTSTART;TZID=${tz}:${fmtLocal(start)}`, `DTEND;TZID=${tz}:${fmtLocal(end)}`)
  } else {
    lines.push(`DTSTART:${fmtUtc(zonedToUtc(start, tz))}`, `DTEND:${fmtUtc(zonedToUtc(end, tz))}`)
  }
  if (rule) {
    lines.push(rrule(rule, start, allDay, tz))
    for (const key of rule.exdates ?? []) {
      const [y, m, d] = key.split('-').map(Number)
      const day = new Date(y, m - 1, d, start.getHours(), start.getMinutes(), start.getSeconds())
      lines.push(allDay ? `EXDATE;VALUE=DATE:${fmtDate(day)}` : `EXDATE;TZID=${tz}:${fmtLocal(day)}`)
    }
  }

  lines.push(`SUMMARY:${escapeText(isEvent ? item.title : `☐ ${item.title}`)}`)
  if (item.location) lines.push(`LOCATION:${escapeText(item.location)}`)
  if (item.description) lines.push(`DESCRIPTION:${escapeText(item.description)}`)
  if (!isEvent) lines.push('CATEGORIES:Tarefa', 'TRANSP:TRANSPARENT')

  if (item.remindAt && startRaw) {
    const minutes = Math.round((toDate(startRaw).getTime() - toDate(item.remindAt).getTime()) / 60_000)
    if (minutes >= 0) {
      lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escapeText(item.title)}`, `TRIGGER:-PT${minutes}M`, 'END:VALARM')
    }
  }
  lines.push('END:VEVENT')
  return lines
}

export function calendarToIcs(items: Item[], opts: { timezone: string; name?: string; now?: Date }): string {
  const now = opts.now ?? new Date()
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Tenohub//Calendario//PT-BR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeText(opts.name ?? 'Tenohub')}`,
    `X-WR-TIMEZONE:${opts.timezone}`,
    'REFRESH-INTERVAL;VALUE=DURATION:PT1H',
    'X-PUBLISHED-TTL:PT1H',
  ]
  for (const item of items) {
    const ev = vevent(item, opts.timezone, now)
    if (ev) lines.push(...ev)
  }
  lines.push('END:VCALENDAR')
  return lines.map(foldLine).join('\r\n') + '\r\n'
}

