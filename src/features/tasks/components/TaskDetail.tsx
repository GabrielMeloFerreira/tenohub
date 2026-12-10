'use client'

import { useState } from 'react'
import { ExternalLink, Flag, Trash2, X } from 'lucide-react'

import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import type { Note } from '@/features/notes/types'
import { formatShortDate } from '@/features/notes/utils'
import { cn } from '@/lib/utils'
import { fromDateInputValue, toDate, toDateInputValue } from '../dates'
import { PRIORITY_META, STATUS_META, STATUS_ORDER } from '../model'
import type { TaskPatch } from '../query'
import type { Task } from '../types'
import { StatusDot } from './TaskBits'

interface TaskDetailProps {
  task: Task | null
  notes: Note[]
  onClose: () => void
  onUpdate: (id: string, patch: TaskPatch) => void
  onDelete: (id: string) => void
  onOpenNote: (noteId: string) => void
}

/** Painel lateral com todos os campos da tarefa. Salva cada campo ao sair dele. */
export default function TaskDetail({ task, notes, onClose, onUpdate, onDelete, onOpenNote }: TaskDetailProps) {
  return (
    <Sheet open={task !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" showCloseButton={false} className="w-full gap-0 p-0 sm:max-w-md">
        {task && (
          <TaskForm
            key={task.id}
            task={task}
            notes={notes}
            onClose={onClose}
            onUpdate={(patch) => onUpdate(task.id, patch)}
            onDelete={() => {
              onDelete(task.id)
              onClose()
            }}
            onOpenNote={onOpenNote}
          />
        )}
      </SheetContent>
    </Sheet>
  )
}

const fieldLabel = 'text-xs font-medium text-muted-foreground'
const inputClass =
  'w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-sm text-foreground outline-none focus-visible:border-ring [color-scheme:light] dark:[color-scheme:dark]'

function TaskForm({
  task,
  notes,
  onClose,
  onUpdate,
  onDelete,
  onOpenNote,
}: {
  task: Task
  notes: Note[]
  onClose: () => void
  onUpdate: (patch: TaskPatch) => void
  onDelete: () => void
  onOpenNote: (noteId: string) => void
}) {
  const [title, setTitle] = useState(task.title)
  const [description, setDescription] = useState(task.description)
  const [dateError, setDateError] = useState<string | null>(null)

  function saveTitle() {
    const value = title.trim()
    if (!value) setTitle(task.title)
    else if (value !== task.title) onUpdate({ title: value })
  }

  function saveDescription() {
    if (description !== task.description) onUpdate({ description })
  }

  function setDate(field: 'startAt' | 'dueAt', value: string) {
    const date = fromDateInputValue(value)
    const start = field === 'startAt' ? date : task.startAt
    const due = field === 'dueAt' ? date : task.dueAt
    if (start && due && toDate(start).getTime() > toDate(due).getTime()) {
      setDateError('O início precisa ser antes do prazo.')
      return
    }
    setDateError(null)
    onUpdate({ [field]: date })
  }

  const linkedNote = task.noteId ? notes.find((n) => n.id === task.noteId) : undefined

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-start gap-2 border-b border-border p-4">
        <div className="min-w-0 flex-1">
          <SheetTitle className="sr-only">Detalhes da tarefa</SheetTitle>
          <SheetDescription className="sr-only">Edite título, status, prioridade, datas e descrição.</SheetDescription>
          <textarea
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={saveTitle}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                e.currentTarget.blur()
              }
            }}
            rows={2}
            maxLength={500}
            aria-label="Título da tarefa"
            className="w-full resize-none bg-transparent text-lg font-semibold text-foreground outline-none"
          />
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar"
          className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <X size={16} />
        </button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-4">
        <div className="flex flex-col gap-1.5">
          <span className={fieldLabel}>Status</span>
          <div role="radiogroup" aria-label="Status" className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1">
            {STATUS_ORDER.map((status) => (
              <button
                key={status}
                type="button"
                role="radio"
                aria-checked={task.status === status}
                onClick={() => onUpdate({ status })}
                className={cn(
                  'inline-flex items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium transition-colors',
                  task.status === status ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <StatusDot status={status} />
                {STATUS_META[status].label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className={fieldLabel}>Prioridade</span>
          <div role="radiogroup" aria-label="Prioridade" className="flex flex-wrap gap-1">
            {PRIORITY_META.map((p) => (
              <button
                key={p.value}
                type="button"
                role="radio"
                aria-checked={task.priority === p.value}
                onClick={() => onUpdate({ priority: p.value })}
                className={cn(
                  'inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs transition-colors',
                  task.priority === p.value ? 'border-ring bg-muted text-foreground' : 'border-border text-muted-foreground hover:text-foreground'
                )}
              >
                <Flag size={12} className={cn(p.value > 0 && 'fill-current', p.text)} />
                {p.short}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1.5">
            <span className={fieldLabel}>Início</span>
            <input
              type="date"
              value={toDateInputValue(task.startAt)}
              onChange={(e) => setDate('startAt', e.target.value)}
              className={inputClass}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={fieldLabel}>Prazo</span>
            <input
              type="date"
              value={toDateInputValue(task.dueAt)}
              onChange={(e) => setDate('dueAt', e.target.value)}
              className={inputClass}
            />
          </label>
          {dateError && (
            <p role="alert" className="col-span-2 text-xs text-destructive">
              {dateError}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <span className={fieldLabel}>Nota vinculada</span>
          <div className="flex gap-2">
            <select
              value={task.noteId ?? ''}
              onChange={(e) => onUpdate({ noteId: e.target.value || null })}
              aria-label="Nota vinculada"
              className={cn(inputClass, 'min-w-0 flex-1')}
            >
              <option value="">Nenhuma</option>
              {notes.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.title || 'Sem título'}
                </option>
              ))}
            </select>
            {linkedNote && (
              <button
                type="button"
                onClick={() => onOpenNote(linkedNote.id)}
                className="inline-flex shrink-0 items-center gap-1 rounded-md border border-border px-2.5 text-xs text-foreground hover:bg-muted"
              >
                <ExternalLink size={12} />
                Abrir
              </button>
            )}
          </div>
        </div>

        <label className="flex flex-1 flex-col gap-1.5">
          <span className={fieldLabel}>Descrição</span>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            onBlur={saveDescription}
            placeholder="Detalhes, links, checklist…"
            maxLength={10_000}
            className={cn(inputClass, 'min-h-32 flex-1 resize-none leading-relaxed')}
          />
        </label>
      </div>

      <footer className="flex items-center justify-between gap-2 border-t border-border px-4 py-3 text-xs text-muted-foreground">
        <span>
          Criada em {formatShortDate(task.createdAt)}
          {task.completedAt && ` · concluída em ${formatShortDate(task.completedAt)}`}
        </span>
        <button
          type="button"
          onClick={() => {
            if (confirm(`Excluir a tarefa "${task.title}"?`)) onDelete()
          }}
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-destructive hover:bg-destructive/10"
        >
          <Trash2 size={13} />
          Excluir
        </button>
      </footer>
    </div>
  )
}
