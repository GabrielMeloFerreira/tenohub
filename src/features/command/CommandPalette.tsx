'use client'

import { useMemo, useRef, useState } from 'react'
import { Dialog } from '@base-ui/react/dialog'
import { CheckSquare, CornerDownLeft, FileText, Search, type LucideIcon } from 'lucide-react'

import type { Note } from '@/features/notes/types'
import { normalize, searchNotes } from '@/features/search/search'
import type { Task } from '@/features/tasks/types'
import { cn } from '@/lib/utils'

export type Command = {
  id: string
  label: string
  icon: LucideIcon
  group: 'Ações' | 'Ir para' | 'Aparência' | 'Foco'
  shortcut?: string
  /** Palavras extras para a busca achar o comando. */
  keywords?: string
  run: () => void
}

interface CommandPaletteProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  commands: Command[]
  notes: Note[]
  tasks: Task[]
  tagNamesOf: (noteId: string) => string[]
  onOpenNote: (id: string) => void
  onOpenTask: (id: string) => void
  onCreateNote: (title: string) => void
  onCreateTask: (text: string) => void
  onFullSearch: (query: string) => void
}

type Item = {
  key: string
  label: string
  hint?: string
  icon: LucideIcon
  group: string
  shortcut?: string
  run: () => void
}

const MAX_PER_GROUP = 6

/**
 * Paleta de comandos (Ctrl/⌘ K), como o "quick switcher" do Discord e a paleta do
 * Linear: ações, navegação, notas e tarefas num campo só, tudo pelo teclado.
 */
export default function CommandPalette(props: CommandPaletteProps) {
  const { open, onOpenChange } = props
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-[70] bg-black/40 backdrop-blur-[2px] transition-opacity data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Popup className="fixed top-[12vh] left-1/2 z-[71] w-[calc(100vw-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-2xl border border-border bg-popover text-popover-foreground shadow-2xl outline-none transition-[opacity,transform] data-ending-style:scale-[0.98] data-ending-style:opacity-0 data-starting-style:scale-[0.98] data-starting-style:opacity-0">
          <Dialog.Title className="sr-only">Paleta de comandos</Dialog.Title>
          {open && <PaletteBody {...props} />}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function PaletteBody({
  onOpenChange,
  commands,
  notes,
  tasks,
  tagNamesOf,
  onOpenNote,
  onOpenTask,
  onCreateNote,
  onCreateTask,
  onFullSearch,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const listRef = useRef<HTMLDivElement>(null)

  const items = useMemo<Item[]>(() => {
    const q = normalize(query.trim())
    const close = (fn: () => void) => () => {
      onOpenChange(false)
      fn()
    }

    const cmdItems: Item[] = commands
      .filter((c) => !q || normalize(`${c.label} ${c.keywords ?? ''}`).includes(q))
      .map((c) => ({ key: `cmd-${c.id}`, label: c.label, icon: c.icon, group: c.group, shortcut: c.shortcut, run: close(c.run) }))

    if (!q) return cmdItems

    const noteItems: Item[] = searchNotes(notes, query, tagNamesOf)
      .slice(0, MAX_PER_GROUP)
      .map(({ note, snippet }) => ({
        key: `note-${note.id}`,
        label: note.title || 'Sem título',
        hint: snippet,
        icon: FileText,
        group: 'Notas',
        run: close(() => onOpenNote(note.id)),
      }))

    const taskItems: Item[] = tasks
      .filter((t) => normalize(t.title).includes(q))
      .slice(0, MAX_PER_GROUP)
      .map((t) => ({
        key: `task-${t.id}`,
        label: t.title,
        hint: t.status === 'done' ? 'Concluída' : undefined,
        icon: CheckSquare,
        group: 'Tarefas',
        run: close(() => onOpenTask(t.id)),
      }))

    const text = query.trim()
    const createItems: Item[] = [
      { key: 'create-task', label: `Criar tarefa “${text}”`, icon: CheckSquare, group: 'Criar', run: close(() => onCreateTask(text)) },
      { key: 'create-note', label: `Criar nota “${text}”`, icon: FileText, group: 'Criar', run: close(() => onCreateNote(text)) },
      { key: 'full-search', label: `Buscar “${text}” em todas as notas`, icon: Search, group: 'Criar', run: close(() => onFullSearch(text)) },
    ]

    return [...cmdItems.slice(0, MAX_PER_GROUP), ...noteItems, ...taskItems, ...createItems]
  }, [query, commands, notes, tasks, tagNamesOf, onOpenChange, onOpenNote, onOpenTask, onCreateNote, onCreateTask, onFullSearch])

  const current = Math.min(active, items.length - 1)

  function scrollIntoView(index: number) {
    listRef.current?.querySelector(`[data-index="${index}"]`)?.scrollIntoView({ block: 'nearest' })
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      const next = (current + 1) % items.length
      setActive(next)
      scrollIntoView(next)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      const next = (current - 1 + items.length) % items.length
      setActive(next)
      scrollIntoView(next)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      items[current]?.run()
    }
  }

  return (
    <div onKeyDown={onKeyDown}>
      <div className="flex items-center gap-3 border-b border-border px-5 py-4">
        <Search size={18} className="shrink-0 text-muted-foreground" />
        <input
          autoFocus
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setActive(0)
          }}
          placeholder="Buscar notas, tarefas ou um comando…"
          aria-label="Buscar notas, tarefas ou um comando"
          aria-controls="palette-list"
          aria-activedescendant={items[current] ? `palette-${items[current].key}` : undefined}
          className="min-w-0 flex-1 bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground/70"
        />
        <kbd className="hidden rounded border border-border px-1.5 py-0.5 font-sans text-[10px] text-muted-foreground sm:inline">
          Esc
        </kbd>
      </div>

      <div id="palette-list" ref={listRef} role="listbox" className="max-h-[min(60vh,28rem)] overflow-y-auto p-2">
        {items.length === 0 && <p className="px-3 py-8 text-center text-sm text-muted-foreground">Nada encontrado.</p>}
        {items.map((item, i) => {
          const header = i === 0 || items[i - 1].group !== item.group ? item.group : null
          const Icon = item.icon
          return (
            <div key={item.key}>
              {header && (
                <div className="px-3 pt-3 pb-1.5 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase first:pt-1">
                  {header}
                </div>
              )}
              <div
                id={`palette-${item.key}`}
                role="option"
                aria-selected={i === current}
                data-index={i}
                onMouseMove={() => setActive(i)}
                onClick={item.run}
                className={cn(
                  'flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm',
                  i === current ? 'bg-muted text-foreground' : 'text-foreground/90'
                )}
              >
                <Icon size={16} className="shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{item.label}</span>
                  {item.hint && <span className="block truncate text-xs text-muted-foreground">{item.hint}</span>}
                </span>
                {item.shortcut && (
                  <kbd className="rounded border border-border px-1.5 py-0.5 font-sans text-[10px] text-muted-foreground">
                    {item.shortcut}
                  </kbd>
                )}
                {i === current && <CornerDownLeft size={14} className="shrink-0 text-muted-foreground" />}
              </div>
            </div>
          )
        })}
      </div>

      <div className="flex items-center gap-4 border-t border-border px-5 py-2.5 text-[11px] text-muted-foreground">
        <span>
          <kbd className="font-sans">↑↓</kbd> navegar
        </span>
        <span>
          <kbd className="font-sans">Enter</kbd> abrir
        </span>
        <span className="ml-auto">Dica: comece a digitar para criar uma tarefa ou nota</span>
      </div>
    </div>
  )
}
