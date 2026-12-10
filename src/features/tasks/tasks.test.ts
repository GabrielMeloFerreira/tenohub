import { describe, expect, it } from 'vitest'

import { toDateInputValue } from './dates'
import { orderBetween, taskRange } from './model'
import { parseQuickTask } from './quick-add'

const now = new Date(2026, 11, 10, 15) // quinta, 10/12/2026
const day = (d: Date | null) => (d ? toDateInputValue(d) : null)

describe('parseQuickTask', () => {
  it.each([
    ['Ligar para o cliente amanhã', 'Ligar para o cliente', '2026-12-11'],
    ['Revisar contrato hoje', 'Revisar contrato', '2026-12-10'],
    ['Pagar boleto até sexta', 'Pagar boleto', '2026-12-11'],
    ['Reunião na quinta', 'Reunião', '2026-12-17'],
    ['Academia segunda-feira', 'Academia', '2026-12-14'],
    ['Entregar relatório 25/12', 'Entregar relatório', '2026-12-25'],
    ['Renovar seguro dia 05/01', 'Renovar seguro', '2027-01-05'],
    ['Viagem 10/02/2027', 'Viagem', '2027-02-10'],
    ['Mandar orçamento em 3 dias', 'Mandar orçamento', '2026-12-13'],
    ['Festa depois de amanhã', 'Festa', '2026-12-12'],
    ['Planejar sprint próxima semana', 'Planejar sprint', '2026-12-17'],
  ])('%s', (text, title, due) => {
    const result = parseQuickTask(text, now)
    expect(result.title).toBe(title)
    expect(day(result.dueAt)).toBe(due)
  })

  it('prioridade com !', () => {
    expect(parseQuickTask('Corrigir bug !urgente', now)).toMatchObject({ title: 'Corrigir bug', priority: 4 })
    expect(parseQuickTask('Ler livro !baixa amanhã', now)).toMatchObject({ title: 'Ler livro', priority: 1 })
    expect(parseQuickTask('Revisar !Média', now).priority).toBe(2)
  })

  it('texto sem data fica intacto', () => {
    expect(parseQuickTask('Comprar pão', now)).toMatchObject({ title: 'Comprar pão', dueAt: null, priority: null })
  })

  it('data inválida não é reconhecida', () => {
    expect(parseQuickTask('Prova 31/02', now)).toMatchObject({ title: 'Prova 31/02', dueAt: null })
  })

  it('só data, sem título: mantém o texto', () => {
    expect(parseQuickTask('amanhã', now)).toMatchObject({ title: 'amanhã', dueAt: null })
  })
})

describe('ordem do quadro', () => {
  it('insere no meio, no começo, no fim', () => {
    expect(orderBetween(1, 2)).toBe(1.5)
    expect(orderBetween(undefined, 5)).toBe(4)
    expect(orderBetween(5, undefined)).toBe(6)
    expect(orderBetween(undefined, undefined)).toBeGreaterThan(0)
  })
})

describe('taskRange', () => {
  const a = new Date(2026, 11, 1, 12)
  const b = new Date(2026, 11, 5, 12)
  it('usa início e prazo; com uma data só, um dia', () => {
    expect(taskRange({ startAt: a, dueAt: b })).toEqual({ start: a, end: b })
    expect(taskRange({ startAt: null, dueAt: b })).toEqual({ start: b, end: b })
    expect(taskRange({ startAt: a, dueAt: null })).toEqual({ start: a, end: a })
    expect(taskRange({ startAt: null, dueAt: null })).toBeNull()
  })
})
