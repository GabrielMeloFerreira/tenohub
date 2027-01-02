import { describe, expect, it } from 'vitest'

import { calendarToIcs, escapeText, foldLine, zonedToUtc } from './ics'
import type { Task } from './types'

const SP = 'America/Sao_Paulo'
const base = {
  description: '',
  location: '',
  allDay: false,
  startAt: null,
  dueAt: null,
  remindAt: null,
  status: 'todo',
  recurrence: null,
  updatedAt: new Date('2027-01-01T00:00:00Z'),
} as const

const ev = (extra: Partial<Task>) => ({ ...base, id: 'e1', kind: 'event', title: 'Reunião', ...extra }) as Task
const task = (extra: Partial<Task>) => ({ ...base, id: 't1', kind: 'task', title: 'Pagar boleto', ...extra }) as Task
const lines = (ics: string) => ics.replace(/\r\n /g, '').split('\r\n')

describe('calendário .ics', () => {
  it('evento com hora sai em UTC; dia inteiro sai como data (fim exclusivo)', () => {
    const ics = calendarToIcs(
      [
        ev({ startAt: new Date('2027-01-10T12:00:00Z'), dueAt: new Date('2027-01-10T13:30:00Z'), location: 'Sala 2' }),
        ev({ id: 'e2', title: 'Férias', allDay: true, startAt: new Date('2027-01-20T15:00:00Z'), dueAt: new Date('2027-01-22T15:00:00Z') }),
      ],
      { timezone: SP }
    )
    const l = lines(ics)
    expect(l[0]).toBe('BEGIN:VCALENDAR')
    expect(l).toContain('DTSTART:20270110T120000Z')
    expect(l).toContain('DTEND:20270110T133000Z')
    expect(l).toContain('LOCATION:Sala 2')
    expect(l).toContain('DTSTART;VALUE=DATE:20270120')
    expect(l).toContain('DTEND;VALUE=DATE:20270123')
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true)
  })

  it('semanal: DTSTART na primeira ocorrência, com fuso, BYDAY e dia pulado', () => {
    // Domingo 10/jan 9h em São Paulo; repete seg e qua.
    const ics = calendarToIcs(
      [
        ev({
          startAt: new Date('2027-01-10T12:00:00Z'),
          dueAt: new Date('2027-01-10T13:00:00Z'),
          recurrence: { freq: 'weekly', interval: 2, weekdays: [1, 3], exdates: ['2027-01-13'] },
        }),
      ],
      { timezone: SP }
    )
    const l = lines(ics)
    expect(l).toContain(`DTSTART;TZID=${SP}:20270111T090000`)
    expect(l).toContain(`DTEND;TZID=${SP}:20270111T100000`)
    expect(l).toContain('RRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE;WKST=SU')
    expect(l).toContain(`EXDATE;TZID=${SP}:20270113T090000`)
  })

  it('mensal no dia 31 usa o último dia de cada mês; até uma data vira UNTIL em UTC', () => {
    const ics = calendarToIcs(
      [ev({ startAt: new Date('2027-01-31T12:00:00Z'), recurrence: { freq: 'monthly', interval: 1, day: 31, until: '2027-06-30' } })],
      { timezone: SP }
    )
    expect(lines(ics)).toContain('RRULE:FREQ=MONTHLY;BYMONTHDAY=28,29,30,31;BYSETPOS=-1;UNTIL=20270701T025959Z')
  })

  it('tarefa aberta com prazo vira evento de dia inteiro; concluída ou sem prazo não entra', () => {
    const ics = calendarToIcs(
      [
        task({ dueAt: new Date('2027-01-15T15:00:00Z'), recurrence: { freq: 'yearly', interval: 1, count: 3 } }),
        task({ id: 't2', title: 'Feita', status: 'done', dueAt: new Date('2027-01-15T15:00:00Z') }),
        task({ id: 't3', title: 'Sem prazo' }),
      ],
      { timezone: SP }
    )
    const l = lines(ics)
    expect(l).toContain('SUMMARY:☐ Pagar boleto')
    expect(l).toContain('DTSTART;VALUE=DATE:20270115')
    expect(l).toContain('RRULE:FREQ=YEARLY;BYMONTH=1;BYMONTHDAY=15;COUNT=3')
    expect(ics).not.toContain('Feita')
    expect(ics).not.toContain('Sem prazo')
  })

  it('lembrete vira alarme com a mesma antecedência', () => {
    const ics = calendarToIcs(
      [ev({ startAt: new Date('2027-01-10T12:00:00Z'), remindAt: new Date('2027-01-10T11:50:00Z') })],
      { timezone: SP }
    )
    expect(lines(ics)).toContain('TRIGGER:-PT10M')
  })

  it('escapa texto e dobra linhas longas em 75 bytes', () => {
    expect(escapeText('a, b; c\\d\ne')).toBe('a\\, b\\; c\\\\d\\ne')
    const folded = foldLine('DESCRIPTION:' + 'ação '.repeat(40))
    for (const part of folded.split('\r\n')) expect(new TextEncoder().encode(part).length).toBeLessThanOrEqual(75)
    expect(folded.split('\r\n').slice(1).every((p) => p.startsWith(' '))).toBe(true)
  })

  it('converte horário de parede para UTC nos fusos (com e sem horário de verão)', () => {
    expect(zonedToUtc(new Date(2027, 0, 10, 9, 0, 0), 'Asia/Tokyo').toISOString()).toBe('2027-01-10T00:00:00.000Z')
    expect(zonedToUtc(new Date(2027, 6, 10, 9, 0, 0), 'Europe/Paris').toISOString()).toBe('2027-07-10T07:00:00.000Z')
    expect(zonedToUtc(new Date(2027, 0, 10, 9, 0, 0), 'Europe/Paris').toISOString()).toBe('2027-01-10T08:00:00.000Z')
  })
})
