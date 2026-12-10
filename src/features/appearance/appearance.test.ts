import { describe, expect, it } from 'vitest'

import { accentForeground, luminance } from './apply'
import { DEFAULT_APPEARANCE, accentHex, parseAppearance, proFeaturesUsed } from './catalog'

describe('parseAppearance', () => {
  it('campos inválidos voltam ao padrão, os válidos ficam', () => {
    expect(parseAppearance({ theme: 'aurora', accent: 'neon', fontScale: 9, editorFont: 'serif' })).toEqual({
      ...DEFAULT_APPEARANCE,
      theme: 'aurora',
      editorFont: 'serif',
    })
  })

  it('qualquer coisa que não seja objeto vira o padrão', () => {
    expect(parseAppearance(null)).toEqual(DEFAULT_APPEARANCE)
    expect(parseAppearance('dark')).toEqual(DEFAULT_APPEARANCE)
  })

  it('cor personalizada precisa ser #rrggbb', () => {
    expect(parseAppearance({ customAccent: 'red' }).customAccent).toBe(DEFAULT_APPEARANCE.customAccent)
    expect(parseAppearance({ customAccent: '#12ab9F' }).customAccent).toBe('#12ab9F')
  })
})

describe('recursos Pro', () => {
  it('temas com gradiente e cor personalizada são Pro; o resto é grátis', () => {
    expect(proFeaturesUsed(DEFAULT_APPEARANCE)).toEqual([])
    expect(proFeaturesUsed({ ...DEFAULT_APPEARANCE, theme: 'onyx', accent: 'blue' })).toEqual([])
    expect(proFeaturesUsed({ ...DEFAULT_APPEARANCE, theme: 'system' })).toEqual([])
    expect(proFeaturesUsed({ ...DEFAULT_APPEARANCE, theme: 'aurora' })).toEqual(['tema Aurora'])
    expect(proFeaturesUsed({ ...DEFAULT_APPEARANCE, accent: 'custom' })).toEqual(['cor personalizada'])
  })
})

describe('acento', () => {
  it('cor do acento e do texto sobre ele', () => {
    expect(accentHex({ ...DEFAULT_APPEARANCE, accent: 'blue' })).toBe('#4C79C9')
    expect(accentHex({ ...DEFAULT_APPEARANCE, accent: 'custom', customAccent: '#ffcc00' })).toBe('#ffcc00')
    expect(accentHex(DEFAULT_APPEARANCE)).toBeNull()
    expect(accentForeground('#ffcc00')).toBe('#1c160e')
    expect(accentForeground('#4C79C9')).toBe('#ffffff')
    expect(luminance('#ffffff')).toBeCloseTo(1)
  })
})
