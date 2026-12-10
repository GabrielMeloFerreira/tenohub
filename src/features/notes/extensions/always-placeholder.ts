import { Extension, isNodeEmpty } from '@tiptap/core'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'

/**
 * Placeholder sempre visível nos blocos vazios (não depende de foco/seleção).
 * 1º bloco → "Título"; 2º bloco → "nota"; coluna vazia → "Escreva aqui…".
 */
export const AlwaysPlaceholder = Extension.create({
  name: 'alwaysPlaceholder',

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey('alwaysPlaceholder'),
        props: {
          decorations(state) {
            const { doc } = state
            const decos: ReturnType<typeof Decoration.node>[] = []
            let index = 0

            doc.forEach((node, offset) => {
              if (node.isTextblock && isNodeEmpty(node)) {
                const text = index === 0 ? 'Título' : index === 1 ? 'nota' : ''
                if (text) {
                  decos.push(
                    Decoration.node(offset, offset + node.nodeSize, {
                      class: 'is-empty',
                      'data-placeholder': text,
                    })
                  )
                }
              }
              // Coluna com um só bloco de texto vazio: mostra onde escrever.
              if (node.type.name === 'columns') {
                node.forEach((column, columnOffset) => {
                  const only = column.firstChild
                  if (column.childCount !== 1 || !only?.isTextblock || !isNodeEmpty(only)) return
                  const from = offset + 1 + columnOffset + 1
                  decos.push(
                    Decoration.node(from, from + only.nodeSize, {
                      class: 'is-empty',
                      'data-placeholder': 'Escreva aqui…',
                    })
                  )
                })
              }
              index += 1
            })

            return DecorationSet.create(doc, decos)
          },
        },
      }),
    ]
  },
})
