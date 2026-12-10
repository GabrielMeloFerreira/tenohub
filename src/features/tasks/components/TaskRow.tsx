'use client'

import { memo, useState } from 'react'
import { Check, FileText, Trash2 } from 'lucide-react'

import { cn } from '@/lib/utils'
import { dayDiff, formatDue, fromDateInputValue, toDateInputValue } from '../dates'
import type { UpdateTaskVars } from '../query'
import type { Task } from '../types'

interface TaskRowProps {
  task: Task
  noteTitle?: string | null
  onUpdate: (vars: UpdateTaskVars) => void
  onDelete: (id: string) => void
  onOpenNote?: (noteId: string) => void
}

function TaskRow({ task, noteTitle, onUpdate, onDelete, onOpenNote }: TaskRowProps) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(task.title)

  const overdue = !task.isDone && task.dueAt !== null && dayDiff(new Date(), task.dueAt) < 0

  function commit() {
    const title = draft.trim()
    setEditing(false)
    if (title && title !== task.title) onUpdate({ id: task.id, title })
    else setDraft(task.title)
  }

  return (
    <li className="group flex items-start gap-3 rounded-md px-2 py-2 hover:bg-muted/60">
      <button
        type="button"
        role="checkbox"
        aria-checked={task.isDone}
        aria-label={task.isDone ? `Reabrir "${task.title}"` : `Concluir "${task.title}"`}
        onClick={() => onUpdate({ id: task.id, isDone: !task.isDone })}
        className={cn(
          'mt-0.5 inline-flex size-4 shrink-0 items-center justify-center rounded border transition-colors',
          task.isDone
            ? 'border-primary bg-primary text-primary-foreground'
            : 'border-muted-foreground/50 hover:border-primary'
        )}
      >
        {task.isDone && <Check size={12} strokeWidth={3} />}
      </button>

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {editing ? (
          <input
            autoFocus
            aria-label="Texto da tarefa"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commit()
              if (e.key === 'Escape') {
                setDraft(task.title)
                setEditing(false)
              }
            }}
            maxLength={500}
            className="w-full rounded border border-border bg-background px-1.5 py-0.5 text-sm text-foreground outline-none focus-visible:border-ring"
          />
        ) : (
          <button
            type="button"
            onClick={() => {
              setDraft(task.title)
              setEditing(true)
            }}
            className={cn(
              'text-left text-sm break-words',
              task.isDone ? 'text-muted-foreground line-through' : 'text-foreground'
            )}
          >
            {task.title}
          </button>
        )}

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label
            className={cn(
              'relative inline-flex items-center gap-1 rounded px-1 py-0.5',
              overdue ? 'text-destructive' : 'text-muted-foreground',
              'focus-within:ring-1 focus-within:ring-ring hover:bg-muted'
            )}
          >
            <span>{task.dueAt ? formatDue(task.dueAt) : 'Sem prazo'}</span>
            <input
              type="date"
              aria-label="Prazo"
              value={toDateInputValue(task.dueAt)}
              onChange={(e) => onUpdate({ id: task.id, dueAt: fromDateInputValue(e.target.value) })}
              className="absolute inset-0 cursor-pointer opacity-0"
            />
          </label>
          {task.noteId && noteTitle !== undefined && (
            <button
              type="button"
              onClick={() => task.noteId && onOpenNote?.(task.noteId)}
              className="inline-flex max-w-[14rem] items-center gap-1 truncate rounded px-1 py-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <FileText size={12} className="shrink-0" />
              <span className="truncate">{noteTitle || 'Sem título'}</span>
            </button>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={() => onDelete(task.id)}
        aria-label={`Excluir "${task.title}"`}
        title="Excluir tarefa"
        className="rounded p-1 text-muted-foreground opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 hover:text-destructive focus-visible:opacity-100"
      >
        <Trash2 size={14} />
      </button>
    </li>
  )
}

export default memo(TaskRow)
