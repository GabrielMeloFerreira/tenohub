'use client'

import { useMemo, useState } from 'react'
import { CalendarDays, Flag, Plus } from 'lucide-react'

import { cn } from '@/lib/utils'
import { formatDue } from '../dates'
import { priorityMeta } from '../model'
import { parseQuickTask } from '../quick-add'
import type { NewTaskInput } from '../hooks/useTasks'

interface QuickAddProps {
  onCreate: (input: NewTaskInput) => void
  /** Prazo usado quando o texto não diz um (ex.: dia selecionado no calendário). */
  defaultDue?: Date | null
  placeholder?: string
  autoFocus?: boolean
  className?: string
}

/**
 * Campo único de nova tarefa que entende datas e prioridade no texto:
 * "Ligar para o cliente amanhã !alta". Mostra o que reconheceu antes de salvar.
 */
export default function QuickAdd({
  onCreate,
  defaultDue = null,
  placeholder = 'Nova tarefa — ex.: "Pagar boleto sexta !alta"',
  autoFocus,
  className,
}: QuickAddProps) {
  const [text, setText] = useState('')
  const parsed = useMemo(() => parseQuickTask(text), [text])
  const due = parsed.dueAt ?? defaultDue

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!parsed.title) return
    onCreate({ title: parsed.title, dueAt: due, priority: parsed.priority ?? 0 })
    setText('')
  }

  return (
    <form onSubmit={submit} className={cn('flex flex-col gap-1.5', className)}>
      <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-2.5 py-1.5 focus-within:border-ring">
        <Plus size={16} className="shrink-0 text-muted-foreground" />
        <input
          autoFocus={autoFocus}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={placeholder}
          aria-label="Nova tarefa"
          maxLength={500}
          className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground/70"
        />
        <button
          type="submit"
          disabled={!parsed.title}
          className="shrink-0 rounded-md bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-40"
        >
          Adicionar
        </button>
      </div>
      {text.trim() && (parsed.dueAt || parsed.priority || defaultDue) && (
        <div className="flex flex-wrap items-center gap-1.5 px-1 text-xs text-muted-foreground" aria-live="polite">
          {due && (
            <span className="inline-flex items-center gap-1 rounded bg-muted px-1.5 py-0.5">
              <CalendarDays size={11} />
              {formatDue(due)}
            </span>
          )}
          {parsed.priority ? (
            <span className={cn('inline-flex items-center gap-1 rounded bg-muted px-1.5 py-0.5', priorityMeta(parsed.priority).text)}>
              <Flag size={11} className="fill-current" />
              {priorityMeta(parsed.priority).label}
            </span>
          ) : null}
        </div>
      )}
    </form>
  )
}
