import { describe, expect, it } from 'vitest'

import { docFromTitleAndText } from '@/features/notes/utils'
import { newId } from '@/lib/id'
import { collectImageIds, imageFileError, imageIdFromSrc, imageSrc, isImageId } from './constants'

describe('imagens: endereços', () => {
  it('ida e volta entre id e src', () => {
    const id = newId()
    expect(isImageId(id)).toBe(true)
    expect(imageIdFromSrc(imageSrc(id))).toBe(id)
  })

  it('só reconhece imagens nossas', () => {
    expect(imageIdFromSrc('https://example.com/a.png')).toBeNull()
    expect(imageIdFromSrc('/api/images/../../etc')).toBeNull()
    expect(imageIdFromSrc('data:image/png;base64,AAAA')).toBeNull()
    expect(imageIdFromSrc(undefined)).toBeNull()
    expect(isImageId('nao-e-uuid')).toBe(false)
  })

  it('coleta as imagens do documento, inclusive dentro de outros blocos, sem repetir', () => {
    const a = newId()
    const b = newId()
    const doc = docFromTitleAndText('Título', 'texto')
    doc.content!.push(
      { type: 'image', attrs: { src: imageSrc(a) } },
      { type: 'callout', content: [{ type: 'image', attrs: { src: imageSrc(b) } }] },
      { type: 'image', attrs: { src: imageSrc(a) } },
      { type: 'image', attrs: { src: 'https://fora.com/x.png' } }
    )
    expect(collectImageIds(doc).sort()).toEqual([a, b].sort())
    expect(collectImageIds(docFromTitleAndText('Sem imagem', ''))).toEqual([])
  })
})

describe('imagens: arquivos aceitos', () => {
  it('aceita PNG, JPG, GIF e WebP até 30 MB', () => {
    expect(imageFileError({ type: 'image/png', size: 1000 })).toBeNull()
    expect(imageFileError({ type: 'image/jpeg', size: 29 * 1024 * 1024 })).toBeNull()
  })

  it('recusa SVG, HEIC, não-imagem e arquivos enormes', () => {
    expect(imageFileError({ type: 'image/svg+xml', size: 10 })).toMatch(/Formato/)
    expect(imageFileError({ type: 'image/heic', size: 10 })).toMatch(/Formato/)
    expect(imageFileError({ type: 'application/pdf', size: 10 })).toMatch(/Formato/)
    expect(imageFileError({ type: 'image/png', size: 31 * 1024 * 1024 })).toMatch(/grande/)
  })
})
