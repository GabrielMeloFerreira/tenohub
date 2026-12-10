'use client'

import { useCallback, useMemo, useState } from 'react'
import { CalendarDays, ChartGantt, Eye, EyeOff, ListTodo, Search, SquareKanban } from 'lucide-react'

import type { Note } from '@/features/notes/types'
import { normalize } from '@/features/search/search'
import { cn } from '@/lib/utils'
import type { TaskView } from '@/stores/ui-store'
import type { NewTaskInput } from '../hooks/useTasks'
import { addDays, dayDiff, startOfWeek, toDate } from '../dates'
import { isOverdue } from '../model'
import type { TaskPatch, UpdateTaskVars } from '../query'
import type { Task } from '../types'
import BoardView from './BoardView'
import CalendarView from './CalendarView'
import ListView from './ListView'
import QuickAdd from './QuickAdd'
import TaskDetail from './TaskDetail'
import TimelineView from './TimelineView'

interface TasksViewProps {
  tasks: Task[]
  notes: Note[]
  view: TaskView
  onChangeView: (view: TaskView) => void
  onCreate: (input: NewTaskInput) => void
  onUpdate: (vars: UpdateTaskVars) => void
  onDelete: (id: string) => void
  onOpenNote: (noteId: string) => void
}

const VIEWS: { value: TaskView; label: string; icon: typeof ListTodo }[] = [
  { value: 'list', label: 'Lista', icon: ListTodo },
  { value: 'board', label: 'Quadro', icon: SquareKanban },
  { value: 'timeline', label: 'Cronograma', icon: ChartGantt },
  { value: 'calendar', label: 'Calendário', icon: CalendarDays },
]

export default function TasksView({
  tasks,
  notes,
  view,
  onChangeView,
  onCreate,
  onUpdate,
  onDelete,
  onOpenNote,
}: TasksViewProps) {
  const [openTaskId, setOpenTaskId] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [hideDone, setHideDone] = useState(false)

  const noteTitles = useMemo(() => new Map(notes.map((n) => [n.id, n.title])), [notes])

  const visible = useMemo(() => {
    const q = normalize(query.trim())
    return tasks.filter((t) => {
      // O quadro tem coluna própria para as concluídas: lá o filtro não se aplica.
      if (hideDone && view !== 'board' && t.status === 'done') return false
      if (!q) return true
      return normalize(`${t.title} ${t.description}`).includes(q)
    })
  }, [tasks, query, hideDone, view])

  const counts = useMemo(() => {
    const now = new Date()
    const weekStart = startOfWeek(now)
    const lastWeekStart = addDays(weekStart, -7)
    let open = 0
    let overdue = 0
    let doing = 0
    let todayTotal = 0
    let todayOpen = 0
    let doneThisWeek = 0
    let doneLastWeek = 0
    for (const t of tasks) {
      if (t.status !== 'done') open++
      if (t.status === 'doing') doing++
      if (isOverdue(t, now)) overdue++
      if (t.dueAt && dayDiff(now, t.dueAt) === 0) {
        todayTotal++
        if (t.status !== 'done') todayOpen++
      }
      if (t.completedAt) {
        const at = toDate(t.completedAt)
        if (dayDiff(weekStart, at) >= 0) doneThisWeek++
        else if (dayDiff(lastWeekStart, at) >= 0) doneLastWeek++
      }
    }
    return { open, overdue, doing, todayTotal, todayOpen, doneThisWeek, doneLastWeek }
  }, [tasks])

  const openTask = openTaskId ? (tasks.find((t) => t.id === openTaskId) ?? null) : null

  const toggleDone = useCallback(
    (task: Task) => onUpdate({ id: task.id, status: task.status === 'done' ? 'todo' : 'done' }),
    [onUpdate]
  )
  const updateById = useCallback((id: string, patch: TaskPatch) => onUpdate({ id, ...patch }), [onUpdate])

  return (
    <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
      <header className="shrink-0 border-b border-border px-4 pt-4 md:px-6">
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
          <div>
            <h2 className="font-serif text-3xl leading-tight font-normal tracking-tight text-foreground">
              Suas <em className="text-primary">tarefas</em>
            </h2>
            <p className="text-xs text-muted-foreground first-letter:uppercase">{todayLabel()}</p>
          </div>

          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1.5 rounded-md border border-border bg-background px-2 py-1 focus-within:border-ring">
              <Search size={13} className="text-muted-foreground" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filtrar"
                aria-label="Filtrar tarefas"
                className="w-24 bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground sm:w-32"
              />
            </label>
            {view !== 'board' && (
              <button
                type="button"
                onClick={() => setHideDone((v) => !v)}
                aria-pressed={hideDone}
                title={hideDone ? 'Mostrar concluídas' : 'Ocultar concluídas'}
                className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs text-muted-foreground hover:text-foreground"
              >
                {hideDone ? <EyeOff size={13} /> : <Eye size={13} />}
                <span className="hidden sm:inline">Concluídas</span>
              </button>
            )}
          </div>
        </div>

        <StatsStrip counts={counts} />

        <QuickAdd onCreate={onCreate} className="mt-3" />

        <nav aria-label="Visualizações" className="-mb-px mt-3 flex gap-1 overflow-x-auto">
          {VIEWS.map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              onClick={() => onChangeView(value)}
              aria-current={view === value ? 'page' : undefined}
              className={cn(
                'inline-flex shrink-0 items-center gap-1.5 border-b-2 px-2.5 pb-2 text-sm transition-colors',
                view === value
                  ? 'border-primary font-medium text-foreground'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              )}
            >
              <Icon size={15} />
              {label}
            </button>
          ))}
        </nav>
      </header>

      <div className={cn('min-h-0 flex-1', view === 'list' ? 'overflow-y-auto px-2 py-3 md:px-6' : 'overflow-hidden', (view === 'board' || view === 'timeline') && 'py-3 md:px-6')}>
        {view === 'list' && (
          <ListView tasks={visible} noteTitles={noteTitles} onOpen={setOpenTaskId} onToggleDone={toggleDone} />
        )}
        {view === 'board' && (
          <BoardView
            tasks={visible}
            noteTitles={noteTitles}
            onOpen={setOpenTaskId}
            onUpdate={onUpdate}
            onCreate={onCreate}
          />
        )}
        {view === 'timeline' && <TimelineView tasks={visible} onOpen={setOpenTaskId} onUpdate={onUpdate} />}
        {view === 'calendar' && (
          <CalendarView tasks={visible} onCreate={onCreate} onOpen={setOpenTaskId} onToggleDone={toggleDone} />
        )}
      </div>

      <TaskDetail
        task={openTask}
        notes={notes}
        onClose={() => setOpenTaskId(null)}
        onUpdate={updateById}
        onDelete={onDelete}
        onOpenNote={(noteId) => {
          setOpenTaskId(null)
          onOpenNote(noteId)
        }}
      />
    </div>
  )
}

function todayLabel() {
  return new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
}

type Counts = {
  open: number
  overdue: number
  doing: number
  todayTotal: number
  todayOpen: number
  doneThisWeek: number
  doneLastWeek: number
}

/** Resumo no topo: o que falta hoje, ritmo da semana, atrasadas e em andamento. */
function StatsStrip({ counts }: { counts: Counts }) {
  const diff = counts.doneThisWeek - counts.doneLastWeek
  const stats = [
    {
      label: 'Para hoje',
      value: counts.todayOpen,
      suffix: counts.todayTotal ? ` / ${counts.todayTotal}` : '',
      hint: counts.todayTotal && !counts.todayOpen ? 'tudo feito por hoje' : `${counts.open} em aberto no total`,
    },
    {
      label: 'Concluídas na semana',
      value: counts.doneThisWeek,
      hint:
        counts.doneLastWeek === 0
          ? 'semana passada: 0'
          : `${diff >= 0 ? '+' : ''}${diff} vs semana passada`,
      tone: diff > 0 ? 'text-emerald-500' : undefined,
    },
    {
      label: 'Atrasadas',
      value: counts.overdue,
      hint: counts.overdue ? 'precisam de atenção' : 'nenhuma, boa!',
      tone: counts.overdue ? 'text-destructive' : undefined,
    },
    { label: 'Em andamento', value: counts.doing, hint: 'no quadro' },
  ]

  return (
    // Celular: uma faixa que rola para o lado; desktop: quatro colunas.
    <div className="-mx-4 mt-3 flex snap-x gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0 lg:grid lg:grid-cols-4 lg:overflow-visible">
      {stats.map((s) => (
        <div
          key={s.label}
          className="min-w-[9.5rem] shrink-0 snap-start rounded-lg border border-border bg-card/60 px-3 py-2 lg:min-w-0"
        >
          <div className="text-[11px] text-muted-foreground">{s.label}</div>
          <div className="text-xl font-semibold text-foreground tabular-nums">
            {s.value}
            {s.suffix && <small className="text-sm font-normal text-muted-foreground">{s.suffix}</small>}
          </div>
          <div className={cn('truncate text-[11px] text-muted-foreground', s.tone)}>{s.hint}</div>
        </div>
      ))}
    </div>
  )
}
