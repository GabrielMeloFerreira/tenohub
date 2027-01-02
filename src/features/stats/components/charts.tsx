'use client'

import { useState } from 'react'

import { cn } from '@/lib/utils'
import { niceMax, type DayValue, type HeatCell } from '../model'

/*
 * Gráficos da tela Estatísticas, em HTML simples. Uma série por gráfico (sem legenda),
 * colunas finas com ponta arredondada, grade discreta, dica ao passar o mouse e, para
 * leitores de tela, a tabela (o botão "Ver como tabela" mostra para todos).
 */

const dayLabel = (d: Date) => d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })
const shortDay = (d: Date) => `${d.getDate()}/${d.getMonth() + 1}`

export function ColumnChart({
  data,
  format,
  ariaLabel,
  showTable,
}: {
  data: { label: string; value: number; tick?: string }[]
  format: (value: number) => string
  ariaLabel: string
  showTable: boolean
}) {
  const [hover, setHover] = useState<number | null>(null)
  const max = niceMax(Math.max(0, ...data.map((d) => d.value)))
  const peak = data.reduce((best, d, i) => (d.value > (data[best]?.value ?? -1) ? i : best), 0)

  if (showTable) return <DataTable rows={data.map((d) => [d.label, format(d.value)])} caption={ariaLabel} />

  return (
    <figure className="m-0" aria-label={ariaLabel}>
      <div className="relative flex h-44 gap-2">
        {/* Eixo: máximo, metade e zero. */}
        <div className="flex w-8 shrink-0 flex-col justify-between text-right text-[10px] text-muted-foreground tabular-nums" aria-hidden>
          <span className="-translate-y-1/2">{max}</span>
          <span>{Number.isInteger(max / 2) ? max / 2 : ''}</span>
          <span className="translate-y-1/2">0</span>
        </div>
        <div className="relative min-w-0 flex-1">
          <div className="pointer-events-none absolute inset-0 flex flex-col justify-between" aria-hidden>
            <span className="border-t border-border/60" />
            <span className="border-t border-border/60" />
            <span className="border-t border-border" />
          </div>
          <div className="absolute inset-0 flex items-end gap-[2px]" onMouseLeave={() => setHover(null)}>
            {data.map((d, i) => (
              <div
                key={i}
                className="relative flex h-full min-w-0 flex-1 items-end justify-center"
                onMouseEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                tabIndex={0}
                aria-label={`${d.label}: ${format(d.value)}`}
              >
                <div
                  className={cn('w-full max-w-6 rounded-t-[4px] bg-[var(--viz-1)] transition-opacity', hover !== null && hover !== i && 'opacity-60')}
                  style={{ height: d.value > 0 ? `max(2px, ${(d.value / max) * 100}%)` : 0 }}
                />
                {i === peak && d.value > 0 && hover === null && (
                  <span className="absolute -translate-y-1 text-[10px] font-medium text-foreground tabular-nums" style={{ bottom: `${(d.value / max) * 100}%` }}>
                    {d.value}
                  </span>
                )}
                {hover === i && (
                  <span
                    role="tooltip"
                    className="absolute z-10 -translate-y-2 rounded-md border border-border bg-popover px-2 py-1 text-[11px] whitespace-nowrap text-popover-foreground shadow-md"
                    style={{ bottom: `${Math.min(100, (d.value / max) * 100)}%` }}
                  >
                    <span className="text-muted-foreground">{d.label} · </span>
                    <span className="font-medium tabular-nums">{format(d.value)}</span>
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-1.5 ml-10 flex gap-[2px] text-[10px] text-muted-foreground" aria-hidden>
        {data.map((d, i) => (
          <span key={i} className="min-w-0 flex-1 text-center whitespace-nowrap">
            {d.tick ?? ''}
          </span>
        ))}
      </div>
    </figure>
  )
}

/** Série diária → colunas com uma marca de data por semana. */
export function dailyColumns(series: DayValue[]) {
  return series.map((d, i) => ({
    label: dayLabel(d.date),
    value: d.value,
    tick: (series.length - 1 - i) % 7 === 0 ? shortDay(d.date) : undefined,
  }))
}

const HEAT = ['bg-muted', 'bg-[var(--viz-seq-1)]', 'bg-[var(--viz-seq-2)]', 'bg-[var(--viz-seq-3)]', 'bg-[var(--viz-seq-4)]']
const WEEK_LETTERS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']

export function ActivityGrid({ grid, showTable }: { grid: HeatCell[][]; showTable: boolean }) {
  const [hover, setHover] = useState<HeatCell | null>(null)
  if (showTable) {
    return (
      <DataTable
        caption="Tarefas concluídas por dia"
        rows={grid.flat().filter((c) => !c.future).map((c) => [dayLabel(c.date), String(c.value)])}
      />
    )
  }
  return (
    <div>
      <div className="flex gap-1">
        <div className="flex flex-col gap-1 pr-1 text-[9px] leading-[14px] text-muted-foreground" aria-hidden>
          {WEEK_LETTERS.map((l, i) => (
            <span key={i} className="h-3.5">
              {i % 2 === 1 ? l : ''}
            </span>
          ))}
        </div>
        {grid.map((week, w) => (
          <div key={w} className="flex flex-col gap-1">
            {week.map((cell) => (
              <span
                key={cell.date.getTime()}
                onMouseEnter={() => setHover(cell)}
                onMouseLeave={() => setHover(null)}
                aria-label={`${dayLabel(cell.date)}: ${cell.value}`}
                className={cn(
                  'size-3.5 rounded-[3px]',
                  cell.future ? 'bg-transparent' : HEAT[cell.level],
                  hover === cell && 'ring-2 ring-foreground/40'
                )}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="mt-2 flex items-center justify-between gap-3 text-[11px] text-muted-foreground">
        <span className="min-h-4 tabular-nums">
          {hover ? `${dayLabel(hover.date)}: ${hover.value} ${hover.value === 1 ? 'tarefa' : 'tarefas'}` : ''}
        </span>
        <span className="flex items-center gap-1" aria-hidden>
          menos
          {HEAT.map((c, i) => (
            <span key={i} className={cn('size-2.5 rounded-[2px]', c)} />
          ))}
          mais
        </span>
      </div>
    </div>
  )
}

export function DataTable({ rows, caption }: { rows: string[][]; caption: string }) {
  return (
    <div className="max-h-56 overflow-y-auto rounded-lg border border-border">
      <table className="w-full text-xs">
        <caption className="sr-only">{caption}</caption>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-border last:border-0">
              <td className="px-3 py-1.5 text-muted-foreground">{r[0]}</td>
              <td className="px-3 py-1.5 text-right font-medium tabular-nums">{r[1]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
