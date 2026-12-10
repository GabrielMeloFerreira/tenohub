import { mergeAttributes, Node, type Editor } from '@tiptap/core'
import { Fragment, type Node as PMNode } from '@tiptap/pm/model'
import { TextSelection } from '@tiptap/pm/state'

/*
 * Colunas, como no Notion: dividir um trecho da nota em 2 ou 3 colunas lado a lado
 * (ex.: imagem | texto), com a nota continuando normal embaixo. No celular as colunas
 * ficam uma embaixo da outra (CSS).
 *
 * Coluna não aceita outras colunas dentro (evita grade dentro de grade).
 */

const COLUMN_CONTENT =
  '(paragraph | heading | bulletList | orderedList | taskList | blockquote | codeBlock | callout | image | horizontalRule)+'

export const Columns = Node.create({
  name: 'columns',
  group: 'block',
  content: 'column{2,3}',
  defining: true,
  isolating: true,

  parseHTML() {
    return [{ tag: 'div[data-columns]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-columns': '', class: 'note-columns' }), 0]
  },
})

export const Column = Node.create({
  name: 'column',
  content: COLUMN_CONTENT,
  defining: true,
  isolating: true,

  parseHTML() {
    return [{ tag: 'div[data-column]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-column': '', class: 'note-column' }), 0]
  },
})

/** Profundidade do nó `columns` que contém o cursor, ou null. */
function columnsDepth(editor: Editor): number | null {
  const { $from } = editor.state.selection
  for (let d = $from.depth; d > 0; d--) {
    if ($from.node(d).type.name === 'columns') return d
  }
  return null
}

export function isInColumns(editor: Editor): boolean {
  return columnsDepth(editor) !== null
}

/** Insere colunas vazias logo depois do bloco atual (nunca no título) e põe o cursor na 1ª. */
export function insertColumns(editor: Editor, count: 2 | 3 = 2) {
  const { state } = editor
  const { $from } = state.selection
  const titleEnd = state.doc.firstChild?.nodeSize ?? 0
  const after = $from.depth === 0 ? state.selection.from : $from.after(1)
  const at = Math.max(after, titleEnd)
  const node = {
    type: 'columns',
    content: Array.from({ length: count }, () => ({ type: 'column', content: [{ type: 'paragraph' }] })),
  }
  // No fim da nota, um parágrafo depois das colunas para continuar escrevendo embaixo.
  const content = at >= state.doc.content.size ? [node, { type: 'paragraph' }] : [node]
  // at → dentro de columns (+1) → dentro da 1ª coluna (+1) → dentro do parágrafo (+1).
  editor.chain().insertContentAt(at, content).setTextSelection(at + 3).focus().run()
}

/** Desfaz as colunas em volta do cursor: o conteúdo de cada coluna volta, em ordem, para a nota. */
export function unwrapColumns(editor: Editor): boolean {
  const depth = columnsDepth(editor)
  if (depth === null) return false
  const { state } = editor
  const { $from } = state.selection
  const columns = $from.node(depth)
  const start = $from.before(depth)
  let blocks = Fragment.empty
  columns.forEach((column: PMNode) => {
    column.forEach((block: PMNode) => {
      // Parágrafo vazio de coluna não utilizada não vira linha em branco na nota.
      if (block.isTextblock && block.content.size === 0 && column.childCount === 1) return
      blocks = blocks.addToEnd(block)
    })
  })
  if (blocks.size === 0) blocks = Fragment.from(state.schema.nodes.paragraph.create())
  const tr = state.tr.replaceWith(start, start + columns.nodeSize, blocks)
  tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(start + 1, tr.doc.content.size))))
  editor.view.dispatch(tr.scrollIntoView())
  editor.commands.focus()
  return true
}

/**
 * "Texto ao lado": põe o bloco em `pos` (ex.: uma imagem) numa coluna à esquerda e abre
 * uma coluna vazia à direita, com o cursor nela.
 */
export function wrapInColumns(editor: Editor, pos: number): boolean {
  const { state } = editor
  const block = state.doc.nodeAt(pos)
  if (!block || state.doc.resolve(pos).depth !== 0) return false
  const { columns, column, paragraph } = state.schema.nodes
  // Imagem ocupa a coluna inteira (o tamanho de antes era relativo à nota toda).
  const content =
    block.type.name === 'image' ? block.type.create({ ...block.attrs, width: null, align: 'center' }) : block
  const left = column.create(null, content)
  const right = column.create(null, paragraph.create())
  const wrapped = columns.create(null, [left, right])
  const isLast = pos + block.nodeSize >= state.doc.content.size
  // Último bloco da nota: um parágrafo depois, para continuar escrevendo embaixo.
  const tr = state.tr.replaceWith(
    pos,
    pos + block.nodeSize,
    isLast ? Fragment.from([wrapped, paragraph.create()]) : wrapped
  )
  // pos → dentro de columns (+1) → depois da coluna da esquerda → dentro da direita (+1) → parágrafo (+1).
  tr.setSelection(TextSelection.create(tr.doc, pos + 1 + left.nodeSize + 2))
  editor.view.dispatch(tr.scrollIntoView())
  editor.commands.focus()
  return true
}
