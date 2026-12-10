import type { JSONContent } from '@tiptap/react'

/*
 * Imagens das notas. Compartilhado entre cliente (upload, editor) e servidor (rota que
 * serve a imagem, limpeza ao excluir notas).
 *
 * Os arquivos ficam no Supabase Storage, bucket privado `note-images`, em
 * `<user_id>/<id>`. Na nota, a imagem aponta para `/api/images/<id>`: um endereço que não
 * expira e que só funciona para o dono (a rota redireciona para uma URL assinada).
 */

export const IMAGE_BUCKET = 'note-images'

/** Mesmos tipos e limite configurados no bucket (migration 0007). SVG fica de fora (pode ter script). */
export const ACCEPTED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'] as const
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024
/** Arquivo original aceito antes de reduzir (fotos de celular costumam ter 3–8 MB). */
export const MAX_SOURCE_BYTES = 30 * 1024 * 1024
/** Lado maior depois de reduzir: nítido numa tela retina na largura da nota. */
export const MAX_IMAGE_DIMENSION = 2000

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'
const ID_RE = new RegExp(`^${UUID}$`, 'i')
const SRC_RE = new RegExp(`^/api/images/(${UUID})$`, 'i')

export function isImageId(value: string): boolean {
  return ID_RE.test(value)
}

export function imageSrc(id: string): string {
  return `/api/images/${id}`
}

/** Id da imagem a partir do `src` guardado na nota; null se não for uma imagem nossa. */
export function imageIdFromSrc(src: unknown): string | null {
  if (typeof src !== 'string') return null
  return SRC_RE.exec(src)?.[1]?.toLowerCase() ?? null
}

export function imageObjectPath(userId: string, id: string): string {
  return `${userId}/${id}`
}

/** Ids de todas as imagens de um documento do editor (sem repetir). */
export function collectImageIds(doc: JSONContent | undefined): string[] {
  const ids = new Set<string>()
  const walk = (node: JSONContent | undefined) => {
    if (!node) return
    if (node.type === 'image') {
      const id = imageIdFromSrc(node.attrs?.src)
      if (id) ids.add(id)
    }
    node.content?.forEach(walk)
  }
  walk(doc)
  return [...ids]
}

/** Motivo para recusar o arquivo, ou null se ele pode ser enviado. */
export function imageFileError(file: { type: string; size: number }): string | null {
  if (!(ACCEPTED_IMAGE_TYPES as readonly string[]).includes(file.type)) {
    return 'Formato não suportado. Use PNG, JPG, GIF ou WebP.'
  }
  if (file.size > MAX_SOURCE_BYTES) return 'Imagem muito grande (máximo de 30 MB).'
  return null
}
