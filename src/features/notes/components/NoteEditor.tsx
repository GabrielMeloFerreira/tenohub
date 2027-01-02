'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useIsMutating } from '@tanstack/react-query'
import { EditorContent, useEditor, type JSONContent } from '@tiptap/react'
import { NotebookPen, Plus } from 'lucide-react'

import { useIsMac } from '@/components/layout/NavSidebar'
import type { FolderWithCount } from '@/features/folders/types'
import type { Tag } from '@/features/tags/types'
import { deepEqual } from '@/lib/deep-equal'
import { cn } from '@/lib/utils'
import { useUiStore, type NoteWidth } from '@/stores/ui-store'
import { isReminderPending } from '@/features/reminders/model'
import { editorExtensions } from '../editor-extensions'
import { exportNoteMarkdown, printNote } from '../export/download'
import { useHasQueuedSave } from '../hooks/useNotes'
import { noteIdOf } from '../sync/pending'
import type { Note } from '../types'
import { countChars, countWords, ensureTitleBodyDoc, extractPlainText, toPlainDoc } from '../utils'
import { toast } from '@/lib/toast'
import EditorContextMenu from './EditorContextMenu'
import NoteHistoryDialog from './NoteHistoryDialog'
import AiMenu from '@/features/ai/components/AiMenu'
import AiResultDialog, { type AiApply } from '@/features/ai/components/AiResultDialog'
import { textToBlocks, type AiRequest } from '@/features/ai/client'
import type { AiAction } from '@/features/ai/catalog'
import { blocksToMarkdown } from '../export/markdown'
import { useRequirePro } from '@/features/pro/plan-context'
import { useUserTemplates } from '@/features/templates/hooks'
import NoteMetaBar from './NoteMetaBar'
import NoteStatusBar from './NoteStatusBar'
import NoteTopBar from './NoteTopBar'
import ToolBar from './ToolBar'
import '../editor.css'

export interface NoteEditorProps {
  note: Note | null
  folders: FolderWithCount[]
  noteTags: Tag[]
  focusMode: boolean
  /** Lista de notas recolhida (ver NoteTopBar). */
  listCollapsed?: boolean
  onToggleList?: () => void
  noteWidth: NoteWidth
  onToggleWidth: () => void
  onChangeContent: (noteId: string, content: JSONContent) => void
  onFlush: (noteId: string) => void
  onMove: (noteId: string, folderId: string | null) => void
  onSetFavorite: (noteId: string, isFavorite: boolean) => void
  onSetPinned: (noteId: string, isPinned: boolean) => void
  onSetShare: (noteId: string, shareToken: string | null) => void
  onSetReminder: (noteId: string, remindAt: Date | null) => void
  onTrash: (noteId: string) => void
  onAddTag: (noteId: string, name: string) => boolean
  onRemoveTag: (noteId: string, tagId: string) => void
  tagSuggestions: (noteId: string, query: string) => Tag[]
  onToggleFocusMode: () => void
  /** Celular: volta para a lista. */
  onBack?: () => void
  /** Botão "Nova nota" quando nenhuma nota está aberta. */
  onCreateNote?: () => void
  /** Conteúdo extra no topo da nota (ex.: tempo do foco no celular). */
  topBarExtra?: React.ReactNode
  /** Botão das tarefas da nota (no topo, junto do lembrete). */
  tasksButton?: React.ReactNode
  /** IA › Transformar em tarefas: cria as escolhidas, ligadas à nota. */
  onCreateTasks?: (noteId: string, items: { title: string; dueAt: Date | null }[]) => void
  emptyText?: string
}

export default function NoteEditor({
  note,
  folders,
  noteTags,
  focusMode,
  listCollapsed,
  onToggleList,
  noteWidth,
  onToggleWidth,
  onChangeContent,
  onFlush,
  onMove,
  onSetFavorite,
  onSetPinned,
  onSetShare,
  onSetReminder,
  onTrash,
  onAddTag,
  onRemoveTag,
  tagSuggestions,
  onToggleFocusMode,
  onBack,
  onCreateNote,
  topBarExtra,
  tasksButton,
  onCreateTasks,
  emptyText = 'Selecione uma nota ou crie uma nova.',
}: NoteEditorProps) {
  const mod = useIsMac() ? '⌘' : 'Ctrl'
  // Nota carregada no editor (id + versão do servidor em que o conteúdo se baseia).
  const loaded = useRef<{ id: string; version: number } | null>(null)
  const [historyOpen, setHistoryOpen] = useState(false)
  const requirePro = useRequirePro()
  const { save: saveTemplate } = useUserTemplates()
  const aiRunCount = useRef(0)
  const [aiRun, setAiRun] = useState<
    { id: number; request: AiRequest; scope: 'note' | 'selection'; range: { from: number; to: number } } | null
  >(null)

  /** Pede algo à IA sobre a seleção (se houver) ou sobre a nota inteira. */
  function startAi(action: AiAction, opts: { instruction?: string; language?: string } = {}) {
    if (!editor) return
    const { from, to, empty } = editor.state.selection
    const json = toPlainDoc(editor.getJSON())
    const useSelection = !empty && action !== 'tasks' && action !== 'continue'
    let text: string
    let range: { from: number; to: number }
    if (useSelection) {
      const slice = editor.state.doc.cut(from, to).toJSON() as JSONContent
      text = blocksToMarkdown(slice.content) || editor.state.doc.textBetween(from, to, '\n\n')
      range = { from, to }
    } else {
      const titleEnd = editor.state.doc.firstChild?.nodeSize ?? 0
      const body = blocksToMarkdown(json.content?.slice(1))
      // Para achar tarefas, o título também ajuda a entender o contexto.
      text = action === 'tasks' ? `${note?.title ?? ''}\n\n${body}` : body
      range = { from: titleEnd, to: editor.state.doc.content.size }
    }
    if (!text.trim()) {
      toast('Escreva algo na nota antes de usar a IA.')
      return
    }
    aiRunCount.current += 1
    setAiRun({ id: aiRunCount.current, request: { action, text, ...opts }, scope: useSelection ? 'selection' : 'note', range })
  }

  function applyAi(text: string, how: AiApply) {
    if (!editor || !aiRun || !note) return
    const blocks = textToBlocks(text)
    if (blocks.length === 0) return
    const size = editor.state.doc.content.size
    const clamp = (n: number) => Math.max(0, Math.min(n, size))
    const range = { from: clamp(aiRun.range.from), to: clamp(aiRun.range.to) }
    const chain = editor.chain().focus()
    if (how === 'replace') {
      const $from = editor.state.doc.resolve(range.from)
      const inline = aiRun.scope === 'selection' && $from.sameParent(editor.state.doc.resolve(range.to)) && blocks.length === 1 && blocks[0].type === 'paragraph'
      chain.insertContentAt(range, inline ? text.trim() : blocks).run()
    } else if (how === 'insert-top') {
      chain.insertContentAt(range.from, { type: 'callout', content: blocks }).run()
    } else if (how === 'insert-end') {
      chain.insertContentAt(size, blocks).run()
    } else {
      // Abaixo do bloco onde a seleção termina.
      const $to = editor.state.doc.resolve(range.to)
      chain.insertContentAt($to.depth > 0 ? $to.after(1) : range.to, blocks).run()
    }
    onFlush(note.id)
  }

  // Área que rola e coluna do texto: ao trocar de nota, volta ao topo e o texto entra
  // com um fade (o editor é o mesmo; só o documento muda).
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const columnRef = useRef<HTMLDivElement | null>(null)

  const callbacks = useRef({ onChangeContent, onFlush })
  useEffect(() => {
    callbacks.current = { onChangeContent, onFlush }
  }, [onChangeContent, onFlush])

  const editor = useEditor({
    extensions: editorExtensions,
    content: note ? ensureTitleBodyDoc(note.content) : '',
    // A ToolBar assina o estado que precisa (useEditorState); o resto do editor não
    // precisa re-renderizar a cada transação (cada tecla, cada movimento do cursor).
    shouldRerenderOnTransaction: false,
    immediatelyRender: false,
    editorProps: {
      attributes: { 'aria-label': 'Conteúdo da nota', 'aria-multiline': 'true', role: 'textbox' },
    },
    onUpdate: ({ editor }) => {
      const id = loaded.current?.id
      // toPlainDoc: sem isso os atributos (títulos, checkboxes, links, imagens) não são salvos.
      if (id) callbacks.current.onChangeContent(id, toPlainDoc(editor.getJSON()))
    },
    onBlur: () => {
      const id = loaded.current?.id
      if (id) callbacks.current.onFlush(id)
    },
  })

  const noteId = note?.id ?? null
  const queuedSave = useHasQueuedSave(noteId)
  const writesInFlight = useIsMutating({
    predicate: (m) => noteId !== null && noteIdOf(m) === noteId,
  })

  useEffect(() => {
    if (!editor || !note) return
    const doc = ensureTitleBodyDoc(note.content)
    const prev = loaded.current

    // Trocou de nota: carrega o documento.
    if (!prev || prev.id !== note.id) {
      loaded.current = { id: note.id, version: note.version }
      editor.commands.setContent(doc, { emitUpdate: false })
      // Sem isso a nota nova abre na altura em que a anterior estava rolada.
      if (scrollRef.current) scrollRef.current.scrollTop = 0
      if (prev) fadeIn(columnRef.current)
      // Nota recém-criada: cursor no título, pronto para digitar.
      const { focusRequest, requestFocus } = useUiStore.getState()
      if (focusRequest === note.id) {
        editor.commands.focus('start')
        requestFocus(null)
      }
      return
    }

    // Mesma nota, mesma versão: o editor já é a fonte do conteúdo. Sem este guard cada
    // tecla voltaria ao editor e o cursor pularia para o fim.
    if (prev.version === note.version) return

    // A versão mudou. Se ainda há escrita local desta nota, espera ela terminar: um
    // conflito, se houver, é resolvido pela fila (query.ts) e cai aqui depois.
    if (queuedSave || writesInFlight > 0) return

    loaded.current = { id: note.id, version: note.version }
    // Nosso próprio save avança a versão sem mudar o texto: nada a fazer. Texto
    // diferente = edição de outro dispositivo; recarrega mantendo o cursor perto.
    if (!deepEqual(editor.getJSON(), doc)) {
      const { from, to } = editor.state.selection
      editor.commands.setContent(doc, { emitUpdate: false })
      const max = editor.state.doc.content.size
      editor.commands.setTextSelection({ from: Math.min(from, max), to: Math.min(to, max) })
    }
  }, [editor, note, queuedSave, writesInFlight])

  const stats = useMemo(() => {
    if (!note) return { words: 0, chars: 0 }
    const text = extractPlainText(note.content)
    return { words: countWords(text), chars: countChars(text) }
  }, [note])

  if (!note) {
    return (
      <div className="hidden h-full flex-1 animate-rise flex-col items-center justify-center gap-3 px-6 text-center md:flex">
        <NotebookPen size={28} className="animate-float text-muted-foreground/50" aria-hidden="true" />
        <p className="text-sm text-muted-foreground">{emptyText}</p>
        {onCreateNote && (
          <button
            type="button"
            onClick={onCreateNote}
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground transition-[opacity,scale] hover:opacity-90 active:scale-95"
          >
            <Plus size={14} />
            Nova nota
          </button>
        )}
        <p className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-muted-foreground/80">
          <span>
            <kbd className="rounded border border-border px-1 font-sans">{mod} Alt N</kbd> nova nota
          </span>
          <span>
            <kbd className="rounded border border-border px-1 font-sans">{mod} K</kbd> buscar e comandos
          </span>
        </p>
      </div>
    )
  }

  const id = note.id

  return (
    // Abrir uma nota: fade no desktop; no celular a nota entra deslizando da direita,
    // como uma tela empilhada sobre a lista.
    <div className="flex h-full w-full min-w-0 flex-1 animate-appear flex-col overflow-hidden bg-background max-md:animate-enter-right">
      <NoteTopBar
        noteId={id}
        title={note.title}
        folders={folders}
        folderId={note.folderId}
        isFavorite={note.isFavorite}
        isPinned={note.isPinned}
        shareToken={note.shareToken}
        remindAt={isReminderPending(note) ? new Date(note.remindAt!) : null}
        focusMode={focusMode}
        listCollapsed={listCollapsed}
        onToggleList={onToggleList}
        noteWidth={noteWidth}
        onToggleWidth={onToggleWidth}
        onMove={(folderId) => onMove(id, folderId)}
        onToggleFavorite={() => onSetFavorite(id, !note.isFavorite)}
        onTogglePinned={() => onSetPinned(id, !note.isPinned)}
        onSetShare={(token) => onSetShare(id, token)}
        onSetReminder={(date) => onSetReminder(id, date)}
        onTrash={() => onTrash(id)}
        onToggleFocusMode={onToggleFocusMode}
        onExportMarkdown={() => {
          // Do editor (e não do cache): inclui o que acabou de ser digitado.
          const doc = editor ? toPlainDoc(editor.getJSON()) : note.content
          exportNoteMarkdown(doc, {
            tags: noteTags.map((t) => t.name),
            folder: folders.find((f) => f.id === note.folderId)?.name ?? null,
            createdAt: note.createdAt,
            updatedAt: note.updatedAt,
          })
        }}
        onPrint={() => {
          if (editor) void printNote(note.title, editor.getHTML())
        }}
        onShowHistory={() => setHistoryOpen(true)}
        onSaveAsTemplate={() => {
          if (!editor || !requirePro('Salvar como modelo')) return
          void saveTemplate({ kind: 'note', name: (note.title || 'Modelo sem título').slice(0, 80), content: toPlainDoc(editor.getJSON()) })
        }}
        onBack={onBack}
        extra={topBarExtra}
        tasksButton={tasksButton}
        aiButton={<AiMenu hasSelection={() => Boolean(editor && !editor.state.selection.empty)} onRun={startAi} />}
      />

      <AiResultDialog
        run={aiRun}
        onClose={() => setAiRun(null)}
        onApply={applyAi}
        onCreateTasks={(items) => {
          onCreateTasks?.(
            id,
            items.map((i) => {
              const [y, m, d] = (i.due ?? '').split('-').map(Number)
              return { title: i.title, dueAt: i.due ? new Date(y, m - 1, d, 12) : null }
            })
          )
          toast(`${items.length} ${items.length === 1 ? 'tarefa criada' : 'tarefas criadas'}`, {
            type: 'success',
            description: 'Ligadas a esta nota. Veja no botão de tarefas no topo.',
          })
        }}
      />

      <ToolBar editor={editor} />

      <NoteHistoryDialog
        key={id}
        open={historyOpen}
        onOpenChange={setHistoryOpen}
        noteId={id}
        getCurrentContent={() => (editor ? toPlainDoc(editor.getJSON()) : null)}
        onRestore={(content, createdAt) => {
          if (!editor) return
          // Vira uma edição normal: salva, sincroniza e Ctrl+Z desfaz.
          editor.commands.setContent(ensureTitleBodyDoc(content), { emitUpdate: true })
          onFlush(id)
          toast(`Versão de ${createdAt.toLocaleString('pt-BR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} restaurada`, {
            description: 'O que estava antes foi guardado no histórico.',
            action: { label: 'Desfazer', onClick: () => editor.commands.undo() },
          })
        }}
      />

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto">
        {/* Coluna centralizada (largura confortável de leitura) ou a tela toda. */}
        <div
          ref={columnRef}
          className={cn(
            'mx-auto w-full px-4 pb-24 md:px-8',
            focusMode ? 'pt-8' : 'pt-5',
            noteWidth === 'centered' && 'max-w-3xl'
          )}
        >
          {/* key: trocar de nota remonta a barra e zera o campo de tag. */}
          <NoteMetaBar
            key={id}
            updatedAt={note.updatedAt}
            createdAt={note.createdAt}
            tags={noteTags}
            onAddTag={(name) => onAddTag(id, name)}
            onRemoveTag={(tagId) => onRemoveTag(id, tagId)}
            suggestionsFor={(query) => tagSuggestions(id, query)}
          />
          <EditorContextMenu editor={editor} onAi={startAi}>
            <EditorContent editor={editor} className="text-foreground" />
          </EditorContextMenu>
        </div>
      </div>

      <NoteStatusBar
        wordCount={stats.words}
        charCount={stats.chars}
        focusMode={focusMode}
        onToggleFocusMode={onToggleFocusMode}
      />
    </div>
  )
}

/** Fade curto da coluna do texto ao trocar de nota (o elemento não é recriado). */
function fadeIn(el: HTMLElement | null) {
  if (!el || typeof el.animate !== 'function') return
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  el.animate(
    [
      { opacity: 0, transform: 'translateY(4px)' },
      { opacity: 1, transform: 'none' },
    ],
    { duration: 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
  )
}
