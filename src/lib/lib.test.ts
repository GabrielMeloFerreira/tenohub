import { describe, expect, it } from 'vitest'

import { ActionError, fail, ok, parseInput, unwrap } from './action-result'
import { deepEqual } from './deep-equal'
import { mergeById } from './pending-writes'
import { safeNext } from './safe-next'
import { z } from 'zod'

describe('deepEqual', () => {
  it('ignora a ordem das chaves (jsonb reordena)', () => {
    expect(deepEqual({ a: 1, b: { c: [1, 2] } }, { b: { c: [1, 2] }, a: 1 })).toBe(true)
  })

  it('diferencia valores, tamanhos e tipos', () => {
    expect(deepEqual({ a: 1 }, { a: 2 })).toBe(false)
    expect(deepEqual([1, 2], [1, 2, 3])).toBe(false)
    expect(deepEqual([1], { 0: 1 })).toBe(false)
    expect(deepEqual(null, {})).toBe(false)
  })

  it('chaves undefined não contam (não existem em JSON)', () => {
    expect(deepEqual({ a: 1, b: undefined }, { a: 1 })).toBe(true)
  })
})

describe('safeNext (open redirect)', () => {
  it.each([
    [null, '/'],
    ['', '/'],
    ['https://evil.com', '/'],
    ['//evil.com', '/'],
    ['/\\evil.com', '/'],
    ['/reset-password', '/reset-password'],
    ['/?a=1', '/?a=1'],
  ])('%s → %s', (input, expected) => {
    expect(safeNext(input)).toBe(expected)
  })
})

describe('action-result', () => {
  it('parseInput devolve a primeira mensagem de erro', () => {
    const schema = z.object({ name: z.string().min(1, 'Informe um nome.') })
    const result = parseInput(schema, { name: '' })
    expect(result.success).toBe(false)
    if (!result.success) expect(result.failure).toEqual(fail('invalid', 'Informe um nome.'))
  })

  it('unwrap devolve o sucesso e lança ActionError na falha', () => {
    expect(unwrap(ok({ id: 'x' }))).toEqual({ ok: true, id: 'x' })
    expect(() => unwrap(fail('not_found', 'Sumiu.'))).toThrow(ActionError)
    try {
      unwrap(fail('conflict', 'Conflito.'))
    } catch (e) {
      expect((e as ActionError).code).toBe('conflict')
    }
  })
})

describe('mergeById', () => {
  const item = (id: string, v: string) => ({ id, v })

  it('mantém o local com escrita pendente e o resto do servidor', () => {
    const result = mergeById(
      [item('a', 'srv'), item('b', 'srv')],
      [item('a', 'local'), item('b', 'local'), item('c', 'novo')],
      (id) => id === 'a' || id === 'c'
    )
    expect(result).toEqual([item('a', 'local'), item('b', 'srv'), item('c', 'novo')])
  })
})
