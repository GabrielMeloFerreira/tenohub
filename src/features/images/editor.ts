'use client'

import { Extension, type Editor } from '@tiptap/core'
import Image from '@tiptap/extension-image'
import { NodeSelection, Plugin, PluginKey } from '@tiptap/pm/state'
import { ReactNodeViewRenderer } from '@tiptap/react'

import { toast } from '@/lib/toast'
import ImageView from './components/ImageView'
import { imageIdFromSrc } from './constants'
import { addImage, ImageFileError } from './upload'

/** Lê a largura (% do texto) guardada no HTML; fora de 10–100 vira tamanho natural. */
function parseWidth(el: HTMLElement): number | null {
  const value = Number(el.getAttribute('data-width'))
  return value >= 10 && value <= 100 ? Math.round(value) : null
}

/**
 * Imagem da nota. Só aceita imagens nossas (/api/images/<id>): colar HTML de outro site
 * não embute imagens externas (rastreio, links que quebram).
 *
 * Atributos além dos do TipTap: `align` (esquerda/meio/direita), `width` (% da largura
 * do texto; null = natural) e `spoiler` (borrada até clicar). A edição fica no ImageView.
 */
export const NoteImage = Image.extend({
  draggable: true,

  addAttributes() {
    return {
      ...this.parent?.(),
      align: {
        default: 'center',
        parseHTML: (el) => {
          const value = el.getAttribute('data-align')
          return value === 'left' || value === 'right' ? value : 'center'
        },
        renderHTML: (attrs) => ({ 'data-align': attrs.align }),
      },
      width: {
        default: null,
        parseHTML: (el) => parseWidth(el as HTMLElement),
        renderHTML: (attrs) => (attrs.width ? { 'data-width': attrs.width } : {}),
      },
      spoiler: {
        default: false,
        parseHTML: (el) => el.hasAttribute('data-spoiler'),
        renderHTML: (attrs) => (attrs.spoiler ? { 'data-spoiler': '' } : {}),
      },
    }
  },

  parseHTML() {
    return [
      {
        tag: 'img[src]',
        getAttrs: (el) => (imageIdFromSrc((el as HTMLElement).getAttribute('src')) ? null : false),
      },
    ]
  },

  addNodeView() {
    return ReactNodeViewRenderer(ImageView)
  },
}).configure({ inline: false, allowBase64: false })

function imageFilesFrom(list: FileList | null | undefined): File[] {
  return Array.from(list ?? []).filter((f) => f.type.startsWith('image/'))
}

/**
 * Insere imagens na nota (botão, colar ou arrastar). Na primeira linha (o título), a
 * imagem vai logo abaixo dela, para o título continuar sendo texto. Com uma imagem (ou
 * outro bloco) selecionada, a nova entra depois dela, nunca no lugar.
 */
export function insertImages(editor: Editor, files: File[], at?: number) {
  const nodes: { type: 'image'; attrs: { src: string; alt: string } }[] = []
  for (const file of files) {
    try {
      const { src } = addImage(file)
      nodes.push({ type: 'image', attrs: { src, alt: file.name.replace(/\.[a-z0-9]+$/i, '') } })
    } catch (e) {
      const message = e instanceof ImageFileError ? e.message : 'Arquivo inválido.'
      toast('Não foi possível adicionar a imagem', { description: message, type: 'error' })
    }
  }
  if (nodes.length === 0) return

  const { selection, doc } = editor.state
  const titleEnd = doc.firstChild?.nodeSize ?? 0
  if (at !== undefined) {
    // Soltou em cima do título: vai para logo depois dele.
    editor.chain().focus().insertContentAt(Math.max(at, titleEnd), nodes).run()
  } else if (selection.$from.index(0) === 0) {
    // Cursor no título: a imagem vai logo abaixo dele.
    editor.chain().focus().insertContentAt(titleEnd, nodes).run()
  } else if (selection instanceof NodeSelection) {
    // Bloco selecionado (ex.: a imagem recém-colada): não substitui, entra depois.
    editor.chain().focus().insertContentAt(selection.to, nodes).run()
  } else {
    editor.chain().focus().insertContent(nodes).run()
  }
}

/** Colar (Ctrl V de um print, por exemplo) e arrastar arquivos de imagem para a nota. */
export const ImageDropPaste = Extension.create({
  name: 'imageDropPaste',

  addProseMirrorPlugins() {
    const editor = this.editor
    return [
      new Plugin({
        key: new PluginKey('imageDropPaste'),
        props: {
          handlePaste(_view, event) {
            const files = imageFilesFrom(event.clipboardData?.files)
            if (files.length === 0) return false
            event.preventDefault()
            insertImages(editor, files)
            return true
          },
          handleDrop(view, event, _slice, moved) {
            if (moved) return false
            const files = imageFilesFrom(event.dataTransfer?.files)
            if (files.length === 0) return false
            event.preventDefault()
            const pos = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos
            insertImages(editor, files, pos)
            return true
          },
        },
      }),
    ]
  },
})
