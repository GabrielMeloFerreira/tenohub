'use client'

import { useMemo, useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'

import { cn } from '@/lib/utils'
import { taskGroup, toDate, type TaskGroupKey } from '../dates'
import type { Task } from '../types'
import TaskListItem from './TaskListItem'

const GROUPS: { key: TaskGroupKey; label: string }[] = [
  { key: 'overdue', label: 'Atrasadas' },
  { key: 'today', label: 'Hoje' },
  { key: 'upcoming', label: 'Próximas' },
  { key: 'someday', label: 'Sem prazo' },
  { key: 'done', label: 'Concluídas' },
]

const dueTime = (t: Task) => (t.dueAt ? toDate(t.dueAt).getTime() : Number.POSITIVE_INFINITY)

interface ListViewProps {
  tasks: Task[]
  noteTitles: Map<string, string>
  onOpen: (id: string) => void
  onToggleDone: (task: Task) => void
}

/** Lista agrupada por prazo; dentro do grupo, prioridade mais alta primeiro. */
export default function ListView({ tasks, noteTitles, onOpen, onToggleDone }: ListViewProps) {
  const [collapsed, setCollapsed] = useState<Set<TaskGroupKey>>(() => new Set(['done']))

  const grouped = useMemo(() => {
    const now = new Date()
    const map = new Map<TaskGroupKey, Task[]>(GROUPS.map((g) => [g.key, []]))
    for (const task of tasks) map.get(taskGroup(task, now))!.push(task)
    for (const [key, list] of map) {
      list.sort((a, b) =>
        key === 'done'
          ? toDate(b.completedAt ?? b.updatedAt).getTime() - toDate(a.completedAt ?? a.updatedAt).getTime()
          : dueTime(a) - dueTime(b) || b.priority - a.priority || a.sortOrder - b.sortOrder
      )
    }
    return map
  }, [tasks])

  function toggle(key: TaskGroupKey) {
    setCollapsed((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  if (tasks.length === 0) {
    return (
      <p className="mt-10 text-center text-sm text-muted-foreground">
        Nenhuma tarefa por aqui. Escreva acima e tecle Enter.
      </p>
    )
  }

  return (
    <div className="mx-auto w-full max-w-3xl">
      {GROUPS.map(({ key, label }) => {
        const list = grouped.get(key) ?? []
        if (list.length === 0) return null
        const open = !collapsed.has(key)
        return (
          <section key={key} className="mb-4" aria-label={label}>
            <h3 className="sticky top-0 z-10 bg-background/90 px-2 py-1.5 backdrop-blur">
              <button
                type="button"
                onClick={() => toggle(key)}
                aria-expanded={open}
                className={cn(
                  'inline-flex items-center gap-1 text-xs font-semibold tracking-wide uppercase',
                  key === 'overdue' ? 'text-destructive' : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                {label}
                <span className="ml-1 rounded-full bg-muted px-1.5 text-[10px] font-medium text-muted-foreground">
                  {list.length}
                </span>
              </button>
            </h3>
            {open && (
              <ul className="flex flex-col">
                {list.map((task) => (
                  <TaskListItem
                    key={task.id}
                    task={task}
                    noteTitle={task.noteId ? (noteTitles.get(task.noteId) ?? null) : undefined}
                    onOpen={onOpen}
                    onToggleDone={onToggleDone}
                  />
                ))}
              </ul>
            )}
          </section>
        )
      })}
    </div>
  )
}
