import { describe, expect, it } from 'vitest'

import { dayDiff, formatDue, fromDateInputValue, monthGrid, taskGroup, toDateInputValue } from './dates'

const now = new Date(2026, 11, 10, 15, 30) // 10/12/2026, qui

describe('input de data', () => {
  it('ida e volta no fuso local, ao meio-dia', () => {
    const d = fromDateInputValue('2026-12-25')!
    expect(d.getHours()).toBe(12)
    expect(toDateInputValue(d)).toBe('2026-12-25')
  })

  it('valor vazio ou inválido vira null', () => {
    expect(fromDateInputValue('')).toBeNull()
    expect(fromDateInputValue('25/12/2026')).toBeNull()
    expect(toDateInputValue(null)).toBe('')
  })
})

describe('formatDue', () => {
  it.each([
    [new Date(2026, 11, 10, 9), 'Hoje'],
    [new Date(2026, 11, 11, 23), 'Amanhã'],
    [new Date(2026, 11, 9, 1), 'Ontem'],
    [new Date(2026, 11, 14, 12), 'seg'],
    [new Date(2026, 11, 25, 12), '25 dez'],
    [new Date(2027, 0, 20, 12), '20 jan 2027'],
  ])('%s → %s', (date, expected) => {
    expect(formatDue(date, now)).toBe(expected)
  })

  it('conta dias de calendário, não 24 h', () => {
    expect(dayDiff(new Date(2026, 11, 10, 23, 59), new Date(2026, 11, 11, 0, 1))).toBe(1)
  })
})

describe('taskGroup', () => {
  it.each([
    [{ status: 'done', dueAt: null }, 'done'],
    [{ status: 'todo', dueAt: null }, 'someday'],
    [{ status: 'doing', dueAt: new Date(2026, 11, 9, 12) }, 'overdue'],
    [{ status: 'todo', dueAt: new Date(2026, 11, 10, 12) }, 'today'],
    [{ status: 'todo', dueAt: new Date(2026, 11, 12, 12) }, 'upcoming'],
  ] as const)('%o → %s', (task, expected) => {
    expect(taskGroup(task, now)).toBe(expected)
  })
})

describe('monthGrid', () => {
  it('42 dias começando no domingo e cobrindo o mês', () => {
    const days = monthGrid(2026, 11)
    expect(days).toHaveLength(42)
    expect(days[0].getDay()).toBe(0)
    expect(toDateInputValue(days[0])).toBe('2026-11-29')
    expect(days.some((d) => toDateInputValue(d) === '2026-12-31')).toBe(true)
  })
})
