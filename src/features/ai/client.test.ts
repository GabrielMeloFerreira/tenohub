import { describe, expect, it } from 'vitest'

import { textToBlocks } from './client'

describe('texto da IA → blocos do editor', () => {
  it('títulos, listas e parágrafos', () => {
    const blocks = textToBlocks('# Resumo\nPrimeiro ponto.\n\n- um\n- **dois**\n1. a\n2. b\nFim')
    expect(blocks.map((b) => b.type)).toEqual(['heading', 'paragraph', 'bulletList', 'orderedList', 'paragraph'])
    expect(blocks[0].attrs).toEqual({ level: 2 })
    expect(blocks[2].content).toHaveLength(2)
    expect(blocks[2].content![1].content![0].content![0].text).toBe('dois')
  })

  it('linhas vazias não viram blocos', () => {
    expect(textToBlocks('\n\nOlá\n\n')).toHaveLength(1)
  })
})
