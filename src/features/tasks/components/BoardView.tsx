'use client'

import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { combine } from '@atlaskit/pragmatic-drag-and-drop/combine'
import {
  draggable,
  dropTargetForElements,
  monitorForElements,
} from '@atlaskit/pragmatic-drag-and-drop/element/adapter'
import { AlignLeft, FileText, Plus } from 'lucide-react'

import { cn } from '@/lib/utils'
import type { NewTaskInput } from '../hooks/useTasks'
import { byBoardOrder, orderAtEnd, orderBetween, STATUS_META, STATUS_ORDER } from '../model'
import type { UpdateTaskVars } from '../query'
import type { Task, TaskStatus } from '../types'
import { DueChip, PriorityFlag, StatusDot } from './TaskBits'

type CardData = { type: 'task-card'; taskId: string; status: TaskStatus; edge: 'top' | 'bottom' }
type ColumnData = { type: 'task-column'; status: TaskStatus }

interface BoardViewProps {
  tasks: Task[]
  noteTitles: Map<string, string>
  onOpen: (id: string) => void
  onUpdate: (vars: UpdateTaskVars) => void
  onCreate: (input: NewTaskInput) => void
}

/** Quadro kanban: arraste os cartões entre as colunas e para reordenar. */
export default function BoardView({ tasks, noteTitles, onOpen, onUpdate, onCreate }: BoardViewProps) {
  const columns = useMemo(() => {
    const map = new Map<TaskStatus, Task[]>(STATUS_ORDER.map((s) => [s, []]))
    for (const task of tasks) map.get(task.status)?.push(task)
    for (const list of map.values()) list.sort(byBoardOrder)
    return map
  }, [tasks])

  // Ao soltar: descobre a coluna e a posição e grava status + ordem numa escrita só.
  const columnsRef = useRef(columns)
  const onUpdateRef = useRef(onUpdate)
  useEffect(() => {
    columnsRef.current = columns
    onUpdateRef.current = onUpdate
  })

  useEffect(() => {
    return monitorForElements({
      canMonitor: ({ source }) => source.data.type === 'task',
      onDrop: ({ source, location }) => {
        const taskId = source.data.taskId as string
        const targets = location.current.dropTargets.map((t) => t.data as CardData | ColumnData)
        const card = targets.find((t): t is CardData => t.type === 'task-card')
        const column = targets.find((t): t is ColumnData => t.type === 'task-column')
        const status = card?.status ?? column?.status
        if (!status) return

        const list = (columnsRef.current.get(status) ?? []).filter((t) => t.id !== taskId)
        let sortOrder: number
        if (card) {
          const index = list.findIndex((t) => t.id === card.taskId)
          const insertAt = card.edge === 'top' ? index : index + 1
          sortOrder = orderBetween(list[insertAt - 1]?.sortOrder, list[insertAt]?.sortOrder)
        } else {
          sortOrder = orderAtEnd(list)
        }
        onUpdateRef.current({ id: taskId, status, sortOrder })
      },
    })
  }, [])

  return (
    <div className="flex h-full snap-x snap-mandatory gap-3 overflow-x-auto px-3 pb-3 md:grid md:snap-none md:grid-cols-3 md:overflow-x-visible md:px-0">
      {STATUS_ORDER.map((status) => (
        <BoardColumn
          key={status}
          status={status}
          tasks={columns.get(status) ?? []}
          noteTitles={noteTitles}
          onOpen={onOpen}
          onCreate={(title) => onCreate({ title, status })}
        />
      ))}
    </div>
  )
}

function BoardColumn({
  status,
  tasks,
  noteTitles,
  onOpen,
  onCreate,
}: {
  status: TaskStatus
  tasks: Task[]
  noteTitles: Map<string, string>
  onOpen: (id: string) => void
  onCreate: (title: string) => void
}) {
  const ref = useRef<HTMLDivElement | null>(null)
  const [over, setOver] = useState(false)
  const [adding, setAdding] = useState(false)
  const [draft, setDraft] = useState('')

  useEffect(() => {
    const el = ref.current
    if (!el) return
    return dropTargetForElements({
      element: el,
      getData: () => ({ type: 'task-column', status }) satisfies ColumnData,
      canDrop: ({ source }) => source.data.type === 'task',
      onDragEnter: () => setOver(true),
      onDragLeave: () => setOver(false),
      onDrop: () => setOver(false),
    })
  }, [status])

  function commit() {
    if (draft.trim()) onCreate(draft.trim())
    setDraft('')
  }

  return (
    <section
      ref={ref}
      aria-label={STATUS_META[status].label}
      className={cn(
        'flex h-full w-[85vw] shrink-0 snap-start flex-col rounded-xl border border-border bg-muted/30 md:w-auto md:min-h-0',
        over && 'border-primary/60 bg-primary/5'
      )}
    >
      <header className="flex items-center justify-between gap-2 px-3 py-2.5">
        <h3 className="flex items-center gap-2 text-sm font-medium text-foreground">
          <StatusDot status={status} />
          {STATUS_META[status].label}
          <span className="rounded-full bg-muted px-1.5 text-[11px] font-normal text-muted-foreground">
            {tasks.length}
          </span>
        </h3>
        <button
          type="button"
          onClick={() => setAdding(true)}
          aria-label={`Adicionar em ${STATUS_META[status].label}`}
          className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <Plus size={14} />
        </button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-2 pb-2">
        {adding && (
          <textarea
            autoFocus
            rows={2}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={() => {
              commit()
              setAdding(false)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                commit()
              }
              if (e.key === 'Escape') {
                setDraft('')
                setAdding(false)
              }
            }}
            placeholder="Título da tarefa"
            aria-label="Título da nova tarefa"
            className="w-full resize-none rounded-lg border border-ring bg-card p-2.5 text-sm text-foreground outline-none"
          />
        )}
        {tasks.map((task) => (
          <BoardCard
            key={task.id}
            task={task}
            noteTitle={task.noteId ? (noteTitles.get(task.noteId) ?? '') : null}
            onOpen={onOpen}
          />
        ))}
        {tasks.length === 0 && !adding && (
          <p className="rounded-lg border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground">
            Arraste tarefas para cá
          </p>
        )}
      </div>
    </section>
  )
}

const BoardCard = memo(function BoardCard({
  task,
  noteTitle,
  onOpen,
}: {
  task: Task
  noteTitle: string | null
  onOpen: (id: string) => void
}) {
  const ref = useRef<HTMLDivElement | null>(null)
  const [dragging, setDragging] = useState(false)
  const [edge, setEdge] = useState<'top' | 'bottom' | null>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    return combine(
      draggable({
        element: el,
        getInitialData: () => ({ type: 'task', taskId: task.id }),
        onDragStart: () => setDragging(true),
        onDrop: () => setDragging(false),
      }),
      dropTargetForElements({
        element: el,
        canDrop: ({ source }) => source.data.type === 'task' && source.data.taskId !== task.id,
        getData: ({ input, element }): CardData => {
          const rect = element.getBoundingClientRect()
          return {
            type: 'task-card',
            taskId: task.id,
            status: task.status,
            edge: input.clientY < rect.top + rect.height / 2 ? 'top' : 'bottom',
          }
        },
        onDrag: ({ self }) => setEdge((self.data as CardData).edge),
        onDragLeave: () => setEdge(null),
        onDrop: () => setEdge(null),
      })
    )
  }, [task.id, task.status])

  const done = task.status === 'done'

  return (
    <div className="relative">
      {edge && (
        <span
          className={cn(
            'pointer-events-none absolute inset-x-1 z-10 h-0.5 rounded-full bg-primary',
            edge === 'top' ? '-top-1.5' : '-bottom-1.5'
          )}
        />
      )}
      <div
        ref={ref}
        role="button"
        tabIndex={0}
        onClick={() => onOpen(task.id)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') onOpen(task.id)
        }}
        className={cn(
          'flex cursor-grab flex-col gap-2 rounded-lg border border-border bg-card p-2.5 text-left shadow-xs transition-[opacity,border-color]',
          'hover:border-muted-foreground/40 focus-visible:ring-1 focus-visible:ring-ring active:cursor-grabbing',
          dragging && 'opacity-40'
        )}
      >
        <span className={cn('text-sm break-words', done ? 'text-muted-foreground line-through' : 'text-foreground')}>
          {task.title}
        </span>
        <span className="flex flex-wrap items-center gap-1.5">
          {!done && <DueChip task={task} />}
          <PriorityFlag priority={task.priority} withLabel />
          {noteTitle !== null && (
            <span className="inline-flex max-w-full items-center gap-1 truncate text-[11px] text-muted-foreground">
              <FileText size={11} className="shrink-0" />
              <span className="truncate">{noteTitle || 'Sem título'}</span>
            </span>
          )}
          {task.description.trim() && (
            <AlignLeft size={12} className="text-muted-foreground" aria-label="Tem descrição" />
          )}
        </span>
      </div>
    </div>
  )
})
