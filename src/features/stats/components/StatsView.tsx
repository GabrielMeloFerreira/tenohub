'use client'

import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowDown, ArrowUp, BarChart3, Lock, Minus } from 'lucide-react'

import ProBadge from '@/features/appearance/components/ProBadge'
import type { Note } from '@/features/notes/types'
import { usePlan } from '@/features/pro/plan-context'
import type { Task } from '@/features/tasks/types'
import { cn } from '@/lib/utils'
import { activityGrid, completedPerDay, focusPerDay, summarize, weekdayTotals } from '../model'
import { listFocusHistory } from '../server/actions'
import { ActivityGrid, ColumnChart, dailyColumns } from './charts'

const WEEKDAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
const minutes = (n: number) => (n >= 60 ? `${Math.floor(n / 60)}h${n % 60 ? ` ${n % 60}min` : ''}` : `${n} min`)

/**
 * Estatísticas de produtividade: resumo da semana (todos) e gráficos de 30 dias,
 * ritmo de 12 semanas e dias mais produtivos (Pro). Tudo calculado no aparelho.
 */
export default function StatsView({ tasks, notes }: { tasks: Task[]; notes: Note[] }) {
  const { isPro, openPro } = usePlan()
  const [now] = useState(() => new Date())
  const { data: sessions = [] } = useQuery({
    queryKey: ['stats', 'focus'],
    queryFn: async () => {
      const r = await listFocusHistory()
      return r.ok ? r.sessions : []
    },
    staleTime: 60_000,
  })

  const stats = useMemo(() => {
    const summary = summarize(tasks, sessions, notes, now)
    const weekdays = weekdayTotals(tasks, 12, now)
    const best = weekdays.some((v) => v > 0) ? weekdays.indexOf(Math.max(...weekdays)) : null
    return {
      summary,
      completed: dailyColumns(completedPerDay(tasks, 30, now)),
      focus: dailyColumns(focusPerDay(sessions, 30, now)),
      grid: activityGrid(tasks, 16, now),
      weekdays: weekdays.map((value, i) => ({ label: WEEKDAYS[i], value, tick: WEEKDAYS[i].slice(0, 3) })),
      best,
    }
  }, [tasks, sessions, notes, now])

  const s = stats.summary

  return (
    <div className="viz-root @container min-w-0 flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-5xl px-4 py-6 md:px-8 md:py-8">
        <header className="mb-6">
          <h2 className="font-serif text-3xl text-foreground">
            Suas <em className="text-primary">estatísticas</em>
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">Como andam suas tarefas, seu foco e suas notas.</p>
        </header>

        <div className="grid grid-cols-2 gap-3 @3xl:grid-cols-4">
          <Tile label="Concluídas em 7 dias" value={String(s.completedWeek)} delta={s.completedWeek - s.completedPrevWeek} />
          <Tile label="Foco em 7 dias" value={minutes(s.focusWeek)} delta={s.focusWeek - s.focusPrevWeek} deltaFormat={minutes} />
          <Tile label="Sequência" value={plural(s.streak, 'dia', 'dias')} hint="dias seguidos concluindo algo" />
          <Tile
            label="No prazo (30 dias)"
            value={s.onTime ? `${Math.round((s.onTime.done / s.onTime.total) * 100)}%` : '—'}
            hint={s.onTime ? `${s.onTime.done} de ${s.onTime.total} com prazo` : 'sem tarefas com prazo concluídas'}
          />
        </div>

        <div className="relative mt-6">
          <div className={cn('grid gap-4 @3xl:grid-cols-2', !isPro && 'pointer-events-none blur-[5px] select-none')} aria-hidden={!isPro}>
            <ChartCard title="Tarefas concluídas por dia" subtitle="Últimos 30 dias">
              {(table) => (
                <ColumnChart data={stats.completed} format={(v) => plural(v, 'tarefa', 'tarefas')} ariaLabel="Tarefas concluídas por dia" showTable={table} />
              )}
            </ChartCard>
            <ChartCard title="Minutos de foco por dia" subtitle="Últimos 30 dias">
              {(table) => <ColumnChart data={stats.focus} format={minutes} ariaLabel="Minutos de foco por dia" showTable={table} />}
            </ChartCard>
            <ChartCard title="Seu ritmo" subtitle="Tarefas concluídas nas últimas 16 semanas">
              {(table) => <ActivityGrid grid={stats.grid} showTable={table} />}
            </ChartCard>
            <ChartCard
              title="Dias mais produtivos"
              subtitle={stats.best !== null ? `${WEEKDAYS[stats.best]} é o seu dia (12 semanas)` : 'Últimas 12 semanas'}
            >
              {(table) => (
                <ColumnChart data={stats.weekdays} format={(v) => plural(v, 'tarefa', 'tarefas')} ariaLabel="Tarefas concluídas por dia da semana" showTable={table} />
              )}
            </ChartCard>
          </div>

          {!isPro && (
            <div className="absolute inset-0 flex items-start justify-center pt-16">
              <div className="max-w-sm rounded-2xl border border-border bg-popover p-5 text-center shadow-xl">
                <p className="flex items-center justify-center gap-2 font-medium text-foreground">
                  <Lock size={15} /> Gráficos completos no Pro <ProBadge />
                </p>
                <p className="mt-1.5 text-sm text-muted-foreground">
                  Veja seu ritmo dia a dia, quanto tempo você focou e em quais dias você rende mais.
                </p>
                <button
                  type="button"
                  onClick={openPro}
                  className="mt-4 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
                >
                  Ver o Pro
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3">
          <Tile label="Notas criadas no mês" value={String(s.notesMonth)} />
          <Tile label="Palavras nessas notas" value={s.wordsMonth.toLocaleString('pt-BR')} />
        </div>
      </div>
    </div>
  )
}

function Tile({
  label,
  value,
  hint,
  delta,
  deltaFormat = String,
}: {
  label: string
  value: string
  hint?: string
  delta?: number
  deltaFormat?: (n: number) => string
}) {
  const Icon = delta === undefined ? null : delta > 0 ? ArrowUp : delta < 0 ? ArrowDown : Minus
  return (
    <div className="rounded-xl border border-border bg-card p-4 text-card-foreground">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-foreground tabular-nums">{value}</p>
      {Icon && (
        <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
          <Icon size={12} />
          {delta === 0 ? 'igual à semana anterior' : `${deltaFormat(Math.abs(delta!))} ${delta! > 0 ? 'a mais' : 'a menos'} que a anterior`}
        </p>
      )}
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

function ChartCard({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle: string
  children: (showTable: boolean) => React.ReactNode
}) {
  const [table, setTable] = useState(false)
  return (
    <section className="rounded-xl border border-border bg-card p-4 text-card-foreground">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
            <BarChart3 size={14} className="text-muted-foreground" /> {title}
          </h3>
          <p className="text-xs text-muted-foreground">{subtitle}</p>
        </div>
        <button type="button" onClick={() => setTable((v) => !v)} className="shrink-0 text-xs text-muted-foreground hover:text-foreground">
          {table ? 'Ver gráfico' : 'Ver como tabela'}
        </button>
      </div>
      {children(table)}
    </section>
  )
}
