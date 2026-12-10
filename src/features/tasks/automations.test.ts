import { describe, expect, it } from 'vitest'

import { automationIsBroken, describeAction, describeTrigger, runAutomations, type Automation, type AutomatableTask } from './automations'
import { completionStreak } from './model'
import { normalizeTaskPatch } from './query'
import type { Task, TaskColumn } from './types'

const TODO = '00000000-0000-4000-8000-0000000000a1'
const DOING = '00000000-0000-4000-8000-0000000000a2'
const REVIEW = '00000000-0000-4000-8000-0000000000a3'
const DONE = '00000000-0000-4000-8000-0000000000a4'
const columns = [
  { id: TODO, name: 'A fazer', category: 'todo' as const },
  { id: DOING, name: 'Em andamento', category: 'doing' as const },
  { id: REVIEW, name: 'Revisão', category: 'doing' as const },
  { id: DONE, name: 'Concluída', category: 'done' as const },
]
const now = new Date(2026, 11, 10, 15)

const task = (over: Partial<AutomatableTask> = {}): AutomatableTask => ({
  columnId: TODO,
  status: 'todo',
  priority: 0,
  startAt: null,
  dueAt: null,
  checklist: [],
  ...over,
})
let n = 0
const rule = (trigger: Automation['trigger'], action: Automation['action'], enabled = true): Automation => ({
  id: `r${n++}`,
  trigger,
  action,
  enabled,
})

describe('runAutomations', () => {
  it('entrar numa coluna dispara a ação', () => {
    const r = rule({ type: 'moved_to_column', columnId: DOING }, { type: 'set_start_today' })
    const { patch, applied } = runAutomations(task(), task({ columnId: DOING, status: 'doing' }), [r], columns, now)
    expect(applied).toEqual([r])
    expect(patch.startAt?.getDate()).toBe(10)
  })

  it('continuar na mesma coluna não dispara de novo', () => {
    const r = rule({ type: 'moved_to_column', columnId: DOING }, { type: 'set_priority', priority: 3 })
    const t = task({ columnId: DOING })
    expect(runAutomations(t, { ...t, priority: 1 }, [r], columns, now).applied).toEqual([])
  })

  it('checklist concluído move para Concluída e marca status', () => {
    const r = rule({ type: 'checklist_completed' }, { type: 'move_to_column', columnId: DONE })
    const before = task({ checklist: [{ id: '1', text: 'a', done: true }, { id: '2', text: 'b', done: false }] })
    const after = task({ checklist: [{ id: '1', text: 'a', done: true }, { id: '2', text: 'b', done: true }] })
    expect(runAutomations(before, after, [r], columns, now).patch).toEqual({ columnId: DONE, status: 'done' })
  })

  it('encadeia: checklist → Concluída → (entrou em Concluída) prioridade 0', () => {
    const a = rule({ type: 'checklist_completed' }, { type: 'move_to_column', columnId: DONE })
    const b = rule({ type: 'moved_to_column', columnId: DONE }, { type: 'set_priority', priority: 0 })
    const before = task({ priority: 4, checklist: [{ id: '1', text: 'a', done: false }] })
    const after = { ...before, checklist: [{ id: '1', text: 'a', done: true }] }
    const result = runAutomations(before, after, [a, b], columns, now)
    expect(result.applied).toEqual([a, b])
    expect(result.patch).toMatchObject({ columnId: DONE, status: 'done', priority: 0 })
  })

  it('não entra em loop: cada regra roda no máximo uma vez', () => {
    const a = rule({ type: 'moved_to_column', columnId: DOING }, { type: 'move_to_column', columnId: REVIEW })
    const b = rule({ type: 'moved_to_column', columnId: REVIEW }, { type: 'move_to_column', columnId: DOING })
    const result = runAutomations(task(), task({ columnId: DOING, status: 'doing' }), [a, b], columns, now)
    expect(result.applied.length).toBeLessThanOrEqual(2)
    expect(result.applied.filter((x) => x === a).length).toBe(1)
  })

  it('criação, prazo só se vazio, regra desativada ignorada', () => {
    const due = rule({ type: 'created' }, { type: 'set_due_if_empty', days: 1 })
    const off = rule({ type: 'created' }, { type: 'set_priority', priority: 4 }, false)
    expect(runAutomations(null, task(), [due, off], columns, now).patch.dueAt?.getDate()).toBe(11)
    expect(runAutomations(null, task({ dueAt: now }), [due], columns, now).applied).toEqual([])
  })

  it('prioridade definida dispara', () => {
    const r = rule({ type: 'priority_set', priority: 4 }, { type: 'move_to_column', columnId: DOING })
    expect(runAutomations(task(), task({ priority: 4 }), [r], columns, now).patch.columnId).toBe(DOING)
  })

  it('início hoje não passa do prazo', () => {
    const r = rule({ type: 'moved_to_column', columnId: DOING }, { type: 'set_start_today' })
    const after = task({ columnId: DOING, dueAt: new Date(2026, 11, 1, 12) })
    expect(runAutomations(task(), after, [r], columns, now).applied).toEqual([])
  })
})

describe('textos e coluna apagada', () => {
  it('descreve gatilho e ação', () => {
    expect(describeTrigger({ type: 'moved_to_column', columnId: DOING }, columns)).toBe('a tarefa entrar em “Em andamento”')
    expect(describeAction({ type: 'set_due_if_empty', days: 1 }, columns)).toContain('amanhã')
  })
  it('detecta coluna que não existe mais', () => {
    expect(automationIsBroken(rule({ type: 'created' }, { type: 'move_to_column', columnId: 'x' }), columns)).toBe(true)
    expect(automationIsBroken(rule({ type: 'created' }, { type: 'move_to_column', columnId: DONE }), columns)).toBe(false)
  })
})

describe('normalizeTaskPatch (coluna ↔ status)', () => {
  const cols = columns.map((c, i) => ({ ...c, userId: '', color: 'gray', position: i, createdAt: now })) as TaskColumn[]
  const base = { status: 'todo', columnId: TODO } as Task
  it('mudar de coluna muda o status', () => {
    expect(normalizeTaskPatch(base, { columnId: REVIEW }, cols)).toEqual({ columnId: REVIEW, status: 'doing' })
  })
  it('concluir leva para a primeira coluna de concluídas', () => {
    expect(normalizeTaskPatch(base, { status: 'done' }, cols)).toEqual({ status: 'done', columnId: DONE })
  })
})

describe('completionStreak', () => {
  const at = (d: number) => ({ completedAt: new Date(2026, 11, d, 9) })
  it('conta dias seguidos até hoje', () => {
    expect(completionStreak([at(10), at(9), at(9), at(8), at(6)], now)).toBe(3)
  })
  it('sem nada hoje, a sequência de ontem ainda vale', () => {
    expect(completionStreak([at(9), at(8)], now)).toBe(2)
  })
  it('sem conclusões recentes: zero', () => {
    expect(completionStreak([at(5)], now)).toBe(0)
    expect(completionStreak([], now)).toBe(0)
  })
})
