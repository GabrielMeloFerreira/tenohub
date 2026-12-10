'use client'

import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

import { cn } from '@/lib/utils'
import {
  MONTHS_LONG,
  WEEKDAYS_SHORT,
  atNoon,
  isSameDay,
  monthGrid,
  toDate,
  toDateInputValue,
} from '../dates'
import type { UpdateTaskVars } from '../query'
import type { Task } from '../types'
import NewTaskForm from './NewTaskForm'
import TaskRow from './TaskRow'

interface CalendarViewProps {
  tasks: Task[]
  onCreate: (title: string, dueAt: Date | null) => void
  onUpdate: (vars: UpdateTaskVars) => void
  onDelete: (id: string) => void
}

const MAX_PER_CELL = 3

/** Calendário mensal das tarefas, pelo prazo. */
export default function CalendarView({ tasks, onCreate, onUpdate, onDelete }: CalendarViewProps) {
  const [today] = useState(() => atNoon(new Date()))
  const [cursor, setCursor] = useState(() => ({ year: today.getFullYear(), month: today.getMonth() }))
  const [selected, setSelected] = useState<Date>(today)

  const days = useMemo(() => monthGrid(cursor.year, cursor.month), [cursor])

  const tasksByDay = useMemo(() => {
    const map = new Map<string, Task[]>()
    for (const task of tasks) {
      if (!task.dueAt) continue
      const key = toDateInputValue(task.dueAt)
      const list = map.get(key) ?? []
      list.push(task)
      map.set(key, list)
    }
    for (const list of map.values()) {
      list.sort((a, b) => Number(a.isDone) - Number(b.isDone) || toDate(a.createdAt).getTime() - toDate(b.createdAt).getTime())
    }
    return map
  }, [tasks])

  const selectedTasks = tasksByDay.get(toDateInputValue(selected)) ?? []

  function shiftMonth(delta: number) {
    setCursor(({ year, month }) => {
      const d = new Date(year, month + delta, 1)
      return { year: d.getFullYear(), month: d.getMonth() }
    })
  }

  function goToday() {
    setCursor({ year: today.getFullYear(), month: today.getMonth() })
    setSelected(today)
  }

  return (
    <div className="flex min-w-0 flex-1 flex-col overflow-hidden lg:flex-row">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col p-4 md:p-6">
        <header className="mb-4 flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-foreground capitalize">
            {MONTHS_LONG[cursor.month]} {cursor.year}
          </h2>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="Mês anterior"
              className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              onClick={goToday}
              className="rounded-md border border-border px-2.5 py-1 text-xs font-medium text-foreground hover:bg-muted"
            >
              Hoje
            </button>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="Próximo mês"
              className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </header>

        <div role="grid" aria-label="Calendário" className="grid min-h-0 flex-1 grid-cols-7 grid-rows-[auto_repeat(6,minmax(0,1fr))] overflow-hidden rounded-lg border border-border">
          <div role="row" className="contents">
            {WEEKDAYS_SHORT.map((w) => (
              <div
                key={w}
                role="columnheader"
                className="border-b border-border bg-muted/40 py-1.5 text-center text-xs font-medium text-muted-foreground capitalize"
              >
                {w}
              </div>
            ))}
          </div>

          {days.map((day, i) => {
            const key = toDateInputValue(day)
            const list = tasksByDay.get(key) ?? []
            const inMonth = day.getMonth() === cursor.month
            const isToday = isSameDay(day, today)
            const isSelected = isSameDay(day, selected)

            return (
              <button
                key={key}
                type="button"
                role="gridcell"
                aria-selected={isSelected}
                aria-label={`${day.getDate()} de ${MONTHS_LONG[day.getMonth()]}${list.length ? `, ${list.length} ${list.length === 1 ? 'tarefa' : 'tarefas'}` : ''}`}
                onClick={() => setSelected(day)}
                className={cn(
                  'flex min-h-16 flex-col gap-0.5 overflow-hidden border-border p-1 text-left align-top transition-colors hover:bg-muted/60',
                  i % 7 !== 6 && 'border-r',
                  i < 35 && 'border-b',
                  !inMonth && 'bg-muted/20 text-muted-foreground/60',
                  isSelected && 'bg-primary/10 ring-1 ring-primary/50 ring-inset'
                )}
              >
                <span
                  className={cn(
                    'inline-flex size-6 shrink-0 items-center justify-center rounded-full text-xs',
                    isToday && 'bg-primary font-semibold text-primary-foreground'
                  )}
                >
                  {day.getDate()}
                </span>
                {list.slice(0, MAX_PER_CELL).map((task) => (
                  <span
                    key={task.id}
                    className={cn(
                      'hidden truncate rounded px-1 text-[11px] leading-4 sm:block',
                      task.isDone
                        ? 'text-muted-foreground line-through'
                        : 'bg-primary/15 text-foreground'
                    )}
                  >
                    {task.title}
                  </span>
                ))}
                {list.length > 0 && (
                  <span className="text-[10px] text-muted-foreground sm:hidden">
                    {list.length} •
                  </span>
                )}
                {list.length > MAX_PER_CELL && (
                  <span className="hidden text-[10px] text-muted-foreground sm:block">
                    +{list.length - MAX_PER_CELL}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </div>

      <aside
        aria-label="Tarefas do dia"
        className="flex max-h-[45%] shrink-0 flex-col border-t border-border lg:max-h-none lg:w-80 lg:border-t-0 lg:border-l"
      >
        <header className="shrink-0 p-4">
          <h3 className="text-sm font-semibold text-foreground">
            {isSameDay(selected, today)
              ? 'Hoje'
              : `${selected.getDate()} de ${MONTHS_LONG[selected.getMonth()]}`}
          </h3>
          <p className="mb-3 text-xs text-muted-foreground">
            {selectedTasks.length === 0
              ? 'Nenhuma tarefa neste dia.'
              : `${selectedTasks.length} ${selectedTasks.length === 1 ? 'tarefa' : 'tarefas'}`}
          </p>
          <NewTaskForm onCreate={onCreate} defaultDue={selected} />
        </header>
        <ul className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
          {selectedTasks.map((task) => (
            <TaskRow key={task.id} task={task} onUpdate={onUpdate} onDelete={onDelete} />
          ))}
        </ul>
      </aside>
    </div>
  )
}
