import { describe, expect, it } from 'vitest'

import { Schema } from '@tiptap/pm/model'

import {
  countWords,
  docFromTitleAndText,
  emptyDoc,
  ensureTitleBodyDoc,
  toPlainDoc,
  extractPlainText,
  formatRelativePast,
  previewFromDoc,
  titleFromDoc,
  withTitleSuffix,
} from './utils'

const doc = docFromTitleAndText('Reunião  de   planejamento', 'Discutir o orçamento do Q4.')

describe('documento → texto', () => {
  it('título é o 1º bloco, com espaços normalizados', () => {
    expect(titleFromDoc(doc)).toBe('Reunião de planejamento')
  })

  it('título é limitado a 200 caracteres', () => {
    expect(titleFromDoc(docFromTitleAndText('a'.repeat(300), ''))).toHaveLength(200)
  })

  it('preview é o corpo, sem o título', () => {
    expect(previewFromDoc(doc)).toBe('Discutir o orçamento do Q4.')
  })

  it('texto puro junta todos os blocos', () => {
    expect(extractPlainText(doc)).toBe('Reunião de planejamento Discutir o orçamento do Q4.')
  })

  it('lê texto de blocos aninhados (listas, callout)', () => {
    const nested = {
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'Lista' }] },
        {
          type: 'bulletList',
          content: [
            { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'um' }] }] },
            { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'dois' }] }] },
          ],
        },
      ],
    }
    expect(previewFromDoc(nested)).toBe('um dois')
  })

  it('conta palavras', () => {
    expect(countWords('')).toBe(0)
    expect(countWords('  uma   duas\ntrês ')).toBe(3)
  })

  it('documento vazio ou sem conteúdo', () => {
    expect(titleFromDoc(undefined)).toBe('')
    expect(extractPlainText({})).toBe('')
    expect(previewFromDoc(emptyDoc())).toBe('')
  })
})

describe('ensureTitleBodyDoc', () => {
  it('documento vazio ganha título + corpo', () => {
    expect(ensureTitleBodyDoc(undefined).content).toHaveLength(2)
    expect(ensureTitleBodyDoc({ type: 'doc', content: [] }).content).toHaveLength(2)
  })

  it('só o título vazio ganha um parágrafo de corpo', () => {
    const result = ensureTitleBodyDoc({ type: 'doc', content: [{ type: 'paragraph' }] })
    expect(result.content).toHaveLength(2)
  })

  it('não mexe em documento com conteúdo', () => {
    expect(ensureTitleBodyDoc(doc)).toBe(doc)
  })
})

describe('withTitleSuffix', () => {
  it('acrescenta o sufixo ao título e preserva o corpo', () => {
    const copy = withTitleSuffix(doc, ' (conflito)')
    expect(titleFromDoc(copy)).toBe('Reunião de planejamento (conflito)')
    expect(previewFromDoc(copy)).toBe(previewFromDoc(doc))
  })

  it('título vazio vira só o sufixo', () => {
    expect(titleFromDoc(withTitleSuffix(emptyDoc(), ' (conflito)'))).toBe('(conflito)')
  })

  it('não altera o documento original', () => {
    const before = JSON.stringify(doc)
    withTitleSuffix(doc, ' x')
    expect(JSON.stringify(doc)).toBe(before)
  })
})

describe('formatRelativePast', () => {
  it('formata intervalos curtos', () => {
    const now = Date.now()
    expect(formatRelativePast(new Date(now - 10_000))).toBe('agora')
    expect(formatRelativePast(new Date(now - 5 * 60_000))).toBe('há 5 min')
    expect(formatRelativePast(new Date(now - 3 * 3_600_000))).toBe('há 3 h')
    expect(formatRelativePast(new Date(now - 2 * 86_400_000))).toBe('há 2 d')
  })

  it('data inválida vira texto vazio', () => {
    expect(formatRelativePast('não é data')).toBe('')
  })
})

describe('toPlainDoc', () => {
  // Schema mínimo: o ProseMirror cria `attrs` com Object.create(null), que a Server
  // Action do React não serializa (os atributos sumiam no banco).
  const schema = new Schema({
    nodes: {
      doc: { content: 'block+' },
      text: {},
      heading: { group: 'block', content: 'text*', attrs: { level: { default: 1 } } },
      taskItem: { group: 'block', content: 'text*', attrs: { checked: { default: false } } },
    },
  })

  it('devolve objetos comuns, preservando os atributos', () => {
    const node = schema.node('doc', null, [
      schema.node('heading', { level: 2 }, [schema.text('Título')]),
      schema.node('taskItem', { checked: true }, [schema.text('feito')]),
    ])
    const raw = node.toJSON()
    expect(Object.getPrototypeOf(raw.content[0].attrs)).toBeNull()

    const plain = toPlainDoc(raw)
    const [heading, task] = plain.content!
    expect(Object.getPrototypeOf(heading.attrs)).toBe(Object.prototype)
    expect(heading.attrs).toEqual({ level: 2 })
    expect(task.attrs).toEqual({ checked: true })
  })
})
