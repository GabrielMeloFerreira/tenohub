'use client'

import { useMemo, useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'

import type { Note } from '@/features/notes/types'
import { taskGroup, toDate, type TaskGroupKey } from '../dates'
import type { UpdateTaskVars } from '../query'
import type { Task } from '../types'
import NewTaskForm from './NewTaskForm'
import TaskRow from './TaskRow'

interface TasksViewProps {
  tasks: Task[]
  notes: Note[]
  onCreate: (title: string, dueAt: Date | null) => void
  onUpdate: (vars: UpdateTaskVars) => void
  onDelete: (id: string) => void
  onOpenNote: (noteId: string) => void
}

const GROUPS: { key: TaskGroupKey; label: string }[] = [
  { key: 'overdue', label: 'Atrasadas' },
  { key: 'today', label: 'Hoje' },
  { key: 'upcoming', label: 'Próximas' },
  { key: 'someday', label: 'Sem prazo' },
  { key: 'done', label: 'Concluídas' },
]

const dueTime = (t: Task) => (t.dueAt ? toDate(t.dueAt).getTime() : Number.POSITIVE_INFINITY)

export default function TasksView({
  tasks,
  notes,
  onCreate,
  onUpdate,
  onDelete,
  onOpenNote,
}: TasksViewProps) {
  const [showDone, setShowDone] = useState(false)

  const grouped = useMemo(() => {
    const now = new Date()
    const map = new Map<TaskGroupKey, Task[]>(GROUPS.map((g) => [g.key, []]))
    for (const task of tasks) map.get(taskGroup(task, now))!.push(task)
    for (const [key, list] of map) {
      list.sort((a, b) =>
        key === 'done'
          ? toDate(b.createdAt).getTime() - toDate(a.createdAt).getTime()
          : dueTime(a) - dueTime(b) || toDate(a.createdAt).getTime() - toDate(b.createdAt).getTime()
      )
    }
    return map
  }, [tasks])

  const noteTitles = useMemo(() => new Map(notes.map((n) => [n.id, n.title])), [notes])
  const openCount = tasks.filter((t) => !t.isDone).length

  return (
    <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
      <header className="shrink-0 border-b border-border px-4 py-4 md:px-8">
        <h2 className="text-lg font-semibold text-foreground">Tarefas</h2>
        <p className="mb-3 text-xs text-muted-foreground">
          {openCount === 0 ? 'Nada pendente.' : `${openCount} ${openCount === 1 ? 'pendente' : 'pendentes'}`}
        </p>
        <NewTaskForm onCreate={onCreate} />
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 py-4 md:px-6">
        {tasks.length === 0 && (
          <p className="mt-8 text-center text-sm text-muted-foreground">
            Nenhuma tarefa ainda. Escreva acima e tecle Enter.
          </p>
        )}

        {GROUPS.map(({ key, label }) => {
          const list = grouped.get(key) ?? []
          if (list.length === 0) return null
          const isDone = key === 'done'
          const open = !isDone || showDone

          return (
            <section key={key} className="mb-5" aria-label={label}>
              <h3 className="mb-1 px-2">
                {isDone ? (
                  <button
                    type="button"
                    onClick={() => setShowDone((v) => !v)}
                    aria-expanded={showDone}
                    className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
                  >
                    {showDone ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                    {label} ({list.length})
                  </button>
                ) : (
                  <span
                    className={
                      key === 'overdue'
                        ? 'text-xs font-medium text-destructive'
                        : 'text-xs font-medium text-muted-foreground'
                    }
                  >
                    {label} ({list.length})
                  </span>
                )}
              </h3>
              {open && (
                <ul>
                  {list.map((task) => (
                    <TaskRow
                      key={task.id}
                      task={task}
                      noteTitle={task.noteId ? (noteTitles.get(task.noteId) ?? null) : undefined}
                      onUpdate={onUpdate}
                      onDelete={onDelete}
                      onOpenNote={onOpenNote}
                    />
                  ))}
                </ul>
              )}
            </section>
          )
        })}
      </div>
    </div>
  )
}
