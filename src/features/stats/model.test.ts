import { describe, expect, it } from 'vitest'

import { activityGrid, completedPerDay, focusPerDay, niceMax, summarize, weekdayTotals } from './model'

const now = new Date(2027, 0, 14, 18) // quinta-feira
const d = (day: number, h = 10) => new Date(2027, 0, day, h)
const done = (day: number, dueDay?: number) => ({
  kind: 'task',
  status: 'done',
  completedAt: d(day),
  dueAt: dueDay ? new Date(2027, 0, dueDay, 12) : null,
})

describe('estatísticas', () => {
  const tasks = [done(14), done(14), done(13, 13), done(12, 10), done(5), { kind: 'event', status: 'todo', completedAt: null, dueAt: null }]

  it('concluídas por dia: janela termina hoje, dias vazios com zero', () => {
    const series = completedPerDay(tasks, 7, now)
    expect(series).toHaveLength(7)
    expect(series.at(-1)).toMatchObject({ value: 2 })
    expect(series.at(-2)).toMatchObject({ value: 1 })
    expect(series[0].date).toEqual(new Date(2027, 0, 8))
  })

  it('foco por dia soma os minutos', () => {
    const series = focusPerDay([{ minutes: 25, endedAt: d(14) }, { minutes: 50, endedAt: d(14, 20) }], 3, now)
    expect(series.map((s) => s.value)).toEqual([0, 0, 75])
  })

  it('resumo: semana × semana anterior, sequência e no prazo', () => {
    const s = summarize(tasks, [{ minutes: 30, endedAt: d(10) }, { minutes: 20, endedAt: d(3) }], [{ createdAt: d(2), wordCount: 120 }, { createdAt: new Date(2026, 11, 30), wordCount: 50 }], now)
    expect(s.completedWeek).toBe(4)
    expect(s.completedPrevWeek).toBe(1)
    expect(s.focusWeek).toBe(30)
    expect(s.focusPrevWeek).toBe(20)
    expect(s.streak).toBe(3)
    expect(s.onTime).toEqual({ done: 1, total: 2 })
    expect(s).toMatchObject({ notesMonth: 1, wordsMonth: 120 })
  })

  it('dias da semana e grade de atividade', () => {
    expect(weekdayTotals(tasks, 2, now)).toEqual([0, 0, 2, 1, 2, 0, 0])
    const grid = activityGrid(tasks, 2, now)
    expect(grid).toHaveLength(2)
    expect(grid[1][4]).toMatchObject({ value: 2, level: 4, future: false })
    expect(grid[1][3]).toMatchObject({ value: 1, level: 2 })
    expect(grid[1][5].future).toBe(true)
  })

  it('eixo com máximo redondo', () => {
    expect(niceMax(0)).toBe(1)
    expect(niceMax(3)).toBe(3)
    expect(niceMax(7)).toBe(10)
    expect(niceMax(23)).toBe(25)
    expect(niceMax(130)).toBe(200)
  })
})
