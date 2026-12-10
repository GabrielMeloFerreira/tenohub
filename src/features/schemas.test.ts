import { describe, expect, it } from 'vitest'

import { passwordSchema, signupSchema } from '@/features/auth/schema'
import { normalizeUrl } from '@/features/notes/link'
import { createNoteSchema, updateNoteContentSchema } from '@/features/notes/server/schema'
import { tagNameSchema } from '@/features/tags/server/schema'

describe('senha', () => {
  it('exige 8 caracteres e um especial', () => {
    expect(passwordSchema.safeParse('abc!').success).toBe(false)
    expect(passwordSchema.safeParse('abcdefgh').success).toBe(false)
    expect(passwordSchema.safeParse('abcdefg!').success).toBe(true)
  })

  it('confirmação precisa bater', () => {
    const result = signupSchema.safeParse({ email: 'a@b.com', password: 'abcdefg!', confirmPassword: 'x' })
    expect(result.success).toBe(false)
  })
})

describe('nome de tag', () => {
  it('remove # e espaços', () => {
    expect(tagNameSchema.parse('  ##Trabalho ')).toBe('Trabalho')
  })

  it('rejeita vazio e longo demais', () => {
    expect(tagNameSchema.safeParse('#').success).toBe(false)
    expect(tagNameSchema.safeParse('a'.repeat(41)).success).toBe(false)
  })
})

describe('conteúdo da nota', () => {
  const id = '0190a000-0000-7000-8000-000000000001'

  it('só aceita documento do TipTap', () => {
    expect(createNoteSchema.safeParse({ id, content: { type: 'doc', content: [] } }).success).toBe(true)
    expect(createNoteSchema.safeParse({ id, content: 'texto' }).success).toBe(false)
    expect(createNoteSchema.safeParse({ id, content: { type: 'paragraph' } }).success).toBe(false)
  })

  it('save exige versão base', () => {
    expect(updateNoteContentSchema.safeParse({ id, content: { type: 'doc' } }).success).toBe(false)
    expect(updateNoteContentSchema.safeParse({ id, baseVersion: 0, content: { type: 'doc' } }).success).toBe(false)
  })
})

describe('normalizeUrl', () => {
  it.each([
    ['exemplo.com', 'https://exemplo.com'],
    ['  https://a.com/x ', 'https://a.com/x'],
    ['mailto:a@b.com', 'mailto:a@b.com'],
    ['a@b.com', 'mailto:a@b.com'],
    ['/notas', '/notas'],
    ['#topo', '#topo'],
    ['', ''],
  ])('%s → %s', (input, expected) => {
    expect(normalizeUrl(input)).toBe(expected)
  })
})
