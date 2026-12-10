'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

import { useIsMobile } from '@/hooks/use-mobile'
import { cn } from '@/lib/utils'
import { MONTHS_LONG, WEEKDAYS_SHORT, addDays, dayDiff, isSameDay, startOfWeek } from '../dates'
import { priorityMeta, taskRange } from '../model'
import type { UpdateTaskVars } from '../query'
import type { Task } from '../types'
import { StatusDot } from './TaskBits'

const WEEKS = 6
const DAYS = WEEKS * 7
const ROW_H = 40

type DragMode = 'move' | 'start' | 'end'
type Drag = { taskId: string; mode: DragMode; originX: number; delta: number }

interface TimelineViewProps {
  tasks: Task[]
  onOpen: (id: string) => void
  onUpdate: (vars: UpdateTaskVars) => void
}

/**
 * Cronograma (Gantt). Cada tarefa é uma barra do início ao prazo:
 * arraste a barra para mudar as datas; arraste as pontas para mudar início ou prazo.
 * Tarefas sem data ficam embaixo — clique na linha para agendar naquele dia.
 */
export default function TimelineView({ tasks, onOpen, onUpdate }: TimelineViewProps) {
  const isMobile = useIsMobile()
  const dayW = isMobile ? 30 : 38
  const nameW = isMobile ? 132 : 240

  const [today] = useState(() => addDays(new Date(), 0))
  const [rangeStart, setRangeStart] = useState(() => addDays(startOfWeek(today), -7))
  const [drag, setDrag] = useState<Drag | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  const days = useMemo(() => Array.from({ length: DAYS }, (_, i) => addDays(rangeStart, i)), [rangeStart])

  const { scheduled, unscheduled } = useMemo(() => {
    const withRange = tasks
      .map((task) => ({ task, range: taskRange(task) }))
      .filter((x): x is { task: Task; range: { start: Date; end: Date } } => x.range !== null)
      .sort((a, b) => a.range.start.getTime() - b.range.start.getTime() || a.range.end.getTime() - b.range.end.getTime())
    return { scheduled: withRange, unscheduled: tasks.filter((t) => !taskRange(t)) }
  }, [tasks])

  // Meses visíveis no cabeçalho (rótulo sobre o primeiro dia de cada mês).
  const months = useMemo(() => {
    const result: { label: string; index: number; span: number }[] = []
    days.forEach((d, i) => {
      const last = result[result.length - 1]
      if (last && days[last.index].getMonth() === d.getMonth()) last.span += 1
      else result.push({ label: '', index: i, span: 1 })
    })
    // Nome inteiro só onde cabe; senão, abreviado ("dez").
    for (const m of result) {
      const d = days[m.index]
      m.label =
        m.span * dayW >= 120
          ? `${MONTHS_LONG[d.getMonth()]} ${d.getFullYear()}`
          : MONTHS_LONG[d.getMonth()].slice(0, 3)
    }
    return result
  }, [days, dayW])

  const todayIndex = dayDiff(rangeStart, today)
  const trackW = DAYS * dayW
  // Fim de semana sombreado: a faixa começa num domingo, então o padrão se repete a cada 7 dias.
  const weekendBg = `repeating-linear-gradient(to right, var(--weekend) 0 ${dayW}px, transparent ${dayW}px ${dayW * 6}px, var(--weekend) ${dayW * 6}px ${dayW * 7}px)`

  function shift(weeks: number) {
    setRangeStart((d) => addDays(d, weeks * 7))
  }

  // Deixa "hoje" visível (no celular a faixa não cabe na tela).
  function scrollToToday(behavior: ScrollBehavior) {
    const el = scrollRef.current
    if (!el || todayIndex < 0 || todayIndex >= DAYS) return
    el.scrollTo({ left: Math.max(0, todayIndex * dayW - (el.clientWidth - nameW) / 3), behavior })
  }

  useEffect(() => {
    scrollToToday('auto')
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só ao abrir e quando o tamanho muda
  }, [dayW])

  function goToday() {
    setRangeStart(addDays(startOfWeek(today), -7))
    requestAnimationFrame(() => scrollToToday('smooth'))
  }

  function previewRange(task: Task, range: { start: Date; end: Date }) {
    if (!drag || drag.taskId !== task.id || drag.delta === 0) return range
    const { mode, delta } = drag
    if (mode === 'move') return { start: addDays(range.start, delta), end: addDays(range.end, delta) }
    if (mode === 'start') {
      const start = addDays(range.start, delta)
      return { start: start > range.end ? range.end : start, end: range.end }
    }
    const end = addDays(range.end, delta)
    return { start: range.start, end: end < range.start ? range.start : end }
  }

  function startDrag(e: React.PointerEvent, task: Task, mode: DragMode) {
    e.preventDefault()
    e.stopPropagation()
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    setDrag({ taskId: task.id, mode, originX: e.clientX, delta: 0 })
  }

  function moveDrag(e: React.PointerEvent) {
    if (!drag) return
    const delta = Math.round((e.clientX - drag.originX) / dayW)
    if (delta !== drag.delta) setDrag({ ...drag, delta })
  }

  function endDrag(e: React.PointerEvent, task: Task, range: { start: Date; end: Date }) {
    if (!drag) return
    const moved = Math.abs(e.clientX - drag.originX) > 3
    const { mode } = drag
    const next = previewRange(task, range)
    setDrag(null)

    if (!moved) {
      onOpen(task.id)
      return
    }
    if (isSameDay(next.start, range.start) && isSameDay(next.end, range.end)) return

    // Tarefa só com prazo continua só com prazo (a menos que a ponta do início seja arrastada).
    const patch: UpdateTaskVars = { id: task.id }
    if (task.startAt || mode === 'start') patch.startAt = next.start
    if (task.dueAt || mode !== 'start') patch.dueAt = next.end
    if (!task.dueAt && mode === 'start') patch.dueAt = next.end
    onUpdate(patch)
  }

  function scheduleAt(e: React.MouseEvent<HTMLDivElement>, task: Task) {
    const rect = e.currentTarget.getBoundingClientRect()
    const index = Math.floor((e.clientX - rect.left) / dayW)
    if (index < 0 || index >= DAYS) return
    onUpdate({ id: task.id, dueAt: days[index] })
  }

  const nameCell = 'sticky left-0 z-10 flex shrink-0 items-center gap-2 border-r border-border bg-background px-3'

  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 items-center justify-between gap-2 px-3 pb-2 md:px-0">
        <p className="hidden text-xs text-muted-foreground sm:block">
          Arraste as barras para mudar as datas; puxe as pontas para esticar.
        </p>
        <div className="ml-auto flex items-center gap-1">
          <button type="button" onClick={() => shift(-1)} aria-label="Semana anterior" className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground">
            <ChevronLeft size={16} />
          </button>
          <button type="button" onClick={goToday} className="rounded-md border border-border px-2.5 py-1 text-xs font-medium text-foreground hover:bg-muted">
            Hoje
          </button>
          <button type="button" onClick={() => shift(1)} aria-label="Próxima semana" className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground">
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="min-h-0 flex-1 overflow-auto rounded-lg border border-border [--weekend:color-mix(in_oklab,var(--color-muted)_55%,transparent)]"
      >
        <div style={{ width: nameW + trackW }} className="relative">
          {/* Cabeçalho: meses + dias */}
          <div className="sticky top-0 z-20 flex border-b border-border bg-background">
            <div className={cn(nameCell, 'z-30 text-xs font-medium text-muted-foreground')} style={{ width: nameW }}>
              Tarefa
            </div>
            <div style={{ width: trackW }}>
              <div className="flex border-b border-border">
                {months.map((m) => (
                  <div
                    key={m.index}
                    style={{ width: m.span * dayW }}
                    className="border-r border-border py-1 text-xs font-medium whitespace-nowrap text-foreground capitalize last:border-r-0"
                  >
                    {/* Fica visível enquanto o mês aparece na tela, mesmo rolando. */}
                    <span className="sticky inline-block px-2" style={{ left: nameW }}>
                      {m.label}
                    </span>
                  </div>
                ))}
              </div>
              <div className="flex">
                {days.map((d, i) => (
                  <div
                    key={i}
                    style={{ width: dayW }}
                    className={cn(
                      'flex flex-col items-center py-1 text-[10px] text-muted-foreground',
                      (d.getDay() === 0 || d.getDay() === 6) && 'bg-[var(--weekend)]'
                    )}
                  >
                    <span className="capitalize">{WEEKDAYS_SHORT[d.getDay()].slice(0, 1)}</span>
                    <span
                      className={cn(
                        'mt-0.5 inline-flex size-5 items-center justify-center rounded-full text-[11px]',
                        i === todayIndex && 'bg-primary font-semibold text-primary-foreground'
                      )}
                    >
                      {d.getDate()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Linha de hoje */}
          {todayIndex >= 0 && todayIndex < DAYS && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 bottom-0 z-[5] w-px bg-primary/70"
              style={{ left: nameW + todayIndex * dayW + dayW / 2 }}
            />
          )}

          {scheduled.length === 0 && unscheduled.length === 0 && (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground">Nenhuma tarefa ainda.</p>
          )}

          {scheduled.map(({ task, range }) => {
            const shown = previewRange(task, range)
            const left = dayDiff(rangeStart, shown.start) * dayW
            const width = (dayDiff(shown.start, shown.end) + 1) * dayW
            const done = task.status === 'done'
            const prio = priorityMeta(task.priority)
            const dragging = drag?.taskId === task.id
            return (
              <div key={task.id} className="flex border-b border-border/60" style={{ height: ROW_H }}>
                <button
                  type="button"
                  onClick={() => onOpen(task.id)}
                  className={cn(nameCell, 'text-left text-sm hover:bg-muted')}
                  style={{ width: nameW }}
                  title={task.title}
                >
                  <StatusDot status={task.status} />
                  <span className={cn('truncate', done ? 'text-muted-foreground line-through' : 'text-foreground')}>
                    {task.title}
                  </span>
                </button>
                <div className="relative overflow-hidden" style={{ width: trackW, backgroundImage: weekendBg }}>
                  <div
                    role="button"
                    aria-label={`${task.title}, de ${shown.start.toLocaleDateString('pt-BR')} a ${shown.end.toLocaleDateString('pt-BR')}. Arraste para mudar as datas.`}
                    tabIndex={0}
                    onPointerDown={(e) => startDrag(e, task, 'move')}
                    onPointerMove={moveDrag}
                    onPointerUp={(e) => endDrag(e, task, range)}
                    onPointerCancel={() => setDrag(null)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') onOpen(task.id)
                    }}
                    className={cn(
                      'group absolute top-1.5 flex h-7 cursor-grab touch-none items-center overflow-hidden rounded-md text-xs font-medium select-none',
                      'focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing',
                      done
                        ? 'bg-muted text-muted-foreground'
                        : task.status === 'doing'
                          ? 'bg-sky-500/85 text-white'
                          : 'bg-primary/85 text-primary-foreground',
                      dragging && 'shadow-lg ring-2 ring-ring'
                    )}
                    style={{ left: left + 2, width: Math.max(width - 4, 12) }}
                  >
                    {task.priority > 0 && <span className={cn('h-full w-1 shrink-0', prio.bg)} />}
                    <span
                      onPointerDown={(e) => startDrag(e, task, 'start')}
                      className="absolute inset-y-0 left-0 w-2 cursor-ew-resize opacity-0 group-hover:bg-black/20 group-hover:opacity-100"
                      aria-hidden="true"
                    />
                    <span className="truncate px-2">{width > 60 ? task.title : ''}</span>
                    <span
                      onPointerDown={(e) => startDrag(e, task, 'end')}
                      className="absolute inset-y-0 right-0 w-2 cursor-ew-resize opacity-0 group-hover:bg-black/20 group-hover:opacity-100"
                      aria-hidden="true"
                    />
                  </div>
                </div>
              </div>
            )
          })}

          {unscheduled.length > 0 && (
            <>
              <div className="flex border-b border-border bg-muted/30">
                <div className={cn(nameCell, 'bg-muted/30 py-1.5 text-xs font-medium text-muted-foreground')} style={{ width: nameW }}>
                  Sem datas
                </div>
                <div className="px-3 py-1.5 text-xs text-muted-foreground" style={{ width: trackW }}>
                  Clique na linha da tarefa para agendar naquele dia
                </div>
              </div>
              {unscheduled.map((task) => (
                <div key={task.id} className="flex border-b border-border/60" style={{ height: ROW_H }}>
                  <button
                    type="button"
                    onClick={() => onOpen(task.id)}
                    className={cn(nameCell, 'text-left text-sm hover:bg-muted')}
                    style={{ width: nameW }}
                    title={task.title}
                  >
                    <StatusDot status={task.status} />
                    <span className="truncate text-muted-foreground">{task.title}</span>
                  </button>
                  <div
                    role="button"
                    tabIndex={-1}
                    aria-label={`Agendar "${task.title}"`}
                    onClick={(e) => scheduleAt(e, task)}
                    className="cursor-copy hover:bg-primary/5"
                    style={{ width: trackW, backgroundImage: weekendBg }}
                  />
                </div>
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  )
}

