'use client'

import { Check, Flag } from 'lucide-react'

import { cn } from '@/lib/utils'
import { formatDue } from '../dates'
import { isOverdue, priorityMeta, STATUS_META } from '../model'
import type { Task, TaskStatus } from '../types'

/** Bandeira de prioridade (nada quando não tem). */
export function PriorityFlag({ priority, withLabel = false }: { priority: number; withLabel?: boolean }) {
  if (priority <= 0) return null
  const meta = priorityMeta(priority)
  return (
    <span className={cn('inline-flex items-center gap-1 text-xs', meta.text)} title={`Prioridade ${meta.label.toLowerCase()}`}>
      <Flag size={12} className="fill-current" />
      {withLabel && meta.label}
    </span>
  )
}

export function StatusDot({ status, className }: { status: TaskStatus; className?: string }) {
  return <span className={cn('inline-block size-2 shrink-0 rounded-full', STATUS_META[status].dot, className)} />
}

export function StatusBadge({ status }: { status: TaskStatus }) {
  if (status === 'todo') return null
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[11px] font-medium',
        status === 'doing' ? 'bg-sky-500/15 text-sky-500' : 'bg-emerald-500/15 text-emerald-500'
      )}
    >
      <StatusDot status={status} className="size-1.5" />
      {STATUS_META[status].label}
    </span>
  )
}

/** Prazo: vermelho se atrasado, destacado se for hoje. */
export function DueChip({ task, className }: { task: Pick<Task, 'dueAt' | 'status' | 'startAt'>; className?: string }) {
  if (!task.dueAt) return null
  const overdue = isOverdue(task)
  const label = formatDue(task.dueAt)
  return (
    <span
      className={cn(
        'inline-flex items-center rounded px-1.5 py-0.5 text-[11px] font-medium',
        overdue
          ? 'bg-destructive/15 text-destructive'
          : label === 'Hoje'
            ? 'bg-primary/15 text-primary'
            : 'bg-muted text-muted-foreground',
        className
      )}
    >
      {task.startAt && formatDue(task.startAt) !== label ? `${formatDue(task.startAt)} → ` : ''}
      {label}
    </span>
  )
}

export function TaskCheckbox({
  task,
  onToggle,
  size = 'md',
}: {
  task: Pick<Task, 'status' | 'title'>
  onToggle: () => void
  size?: 'sm' | 'md'
}) {
  const done = task.status === 'done'
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={done}
      aria-label={done ? `Reabrir "${task.title}"` : `Concluir "${task.title}"`}
      onClick={(e) => {
        e.stopPropagation()
        onToggle()
      }}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full border transition-colors',
        size === 'sm' ? 'size-4' : 'size-[18px]',
        done
          ? 'border-emerald-500 bg-emerald-500 text-white'
          : 'border-muted-foreground/50 hover:border-emerald-500 hover:bg-emerald-500/10'
      )}
    >
      {done && <Check size={size === 'sm' ? 10 : 12} strokeWidth={3} />}
    </button>
  )
}
