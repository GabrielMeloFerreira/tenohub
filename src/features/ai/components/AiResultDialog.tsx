'use client'

import { useEffect, useRef, useState } from 'react'
import { Check, Copy, RotateCcw, Sparkles } from 'lucide-react'

import AppDialog from '@/components/ui/app-dialog'
import { usePlan } from '@/features/pro/plan-context'
import { cn } from '@/lib/utils'
import { AI_ACTION_LABELS, type AiAction } from '../catalog'
import { runAi, type AiOutcome, type AiRequest, type AiTaskItem } from '../client'

export type AiApply = 'replace' | 'insert-below' | 'insert-top' | 'insert-end'

const APPLY_LABEL: Record<AiApply, string> = {
  replace: 'Substituir',
  'insert-below': 'Inserir abaixo',
  'insert-top': 'Inserir no topo',
  'insert-end': 'Inserir no fim',
}

/** Botões de cada ação (o primeiro é o principal). */
function applyOptions(action: AiAction, scope: 'note' | 'selection'): AiApply[] {
  if (action === 'summarize') return scope === 'note' ? ['insert-top'] : ['insert-below', 'replace']
  if (action === 'continue') return ['insert-end']
  if (action === 'ask') return scope === 'selection' ? ['insert-below', 'replace'] : ['insert-below']
  return ['replace', 'insert-below']
}

const dueLabel = (due: string) => {
  const [y, m, d] = due.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })
}

/**
 * Resposta da IA: o texto aparece enquanto é escrito; depois, Substituir/Inserir/Copiar.
 * Em "Transformar em tarefas", uma lista para escolher o que vira tarefa.
 */
export default function AiResultDialog({
  run,
  onClose,
  onApply,
  onCreateTasks,
}: {
  run: { id: number; request: AiRequest; scope: 'note' | 'selection' } | null
  onClose: () => void
  onApply: (text: string, how: AiApply) => void
  onCreateTasks: (items: AiTaskItem[]) => void
}) {
  return (
    <AppDialog
      open={run !== null}
      onOpenChange={(o) => !o && onClose()}
      size="lg"
      title={
        <span className="flex items-center gap-2">
          <Sparkles size={16} className="text-primary" />
          {run ? AI_ACTION_LABELS[run.request.action].replace('…', '') : 'IA'}
        </span>
      }
      description={run?.scope === 'selection' ? 'Sobre o trecho selecionado.' : 'Sobre a nota inteira.'}
    >
      {run && <Body key={run.id} run={run} onClose={onClose} onApply={onApply} onCreateTasks={onCreateTasks} />}
    </AppDialog>
  )
}

function Body({
  run,
  onClose,
  onApply,
  onCreateTasks,
}: {
  run: { id: number; request: AiRequest; scope: 'note' | 'selection' }
  onClose: () => void
  onApply: (text: string, how: AiApply) => void
  onCreateTasks: (items: AiTaskItem[]) => void
}) {
  const { openPro } = usePlan()
  const [attempt, setAttempt] = useState(0)
  const [text, setText] = useState('')
  const [outcome, setOutcome] = useState<AiOutcome | null>(null)
  const [picked, setPicked] = useState<Set<number>>(new Set())
  const [copied, setCopied] = useState(false)
  const scroller = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    runAi(
      run.request,
      (t) => {
        setText(t)
        scroller.current?.scrollTo({ top: scroller.current.scrollHeight })
      },
      controller.signal
    ).then((result) => {
      if (controller.signal.aborted) return
      setOutcome(result)
      if (result.ok && result.kind === 'tasks') setPicked(new Set(result.items.map((_, i) => i)))
    })
    return () => controller.abort()
  }, [run.request, attempt])

  const retry = () => {
    setText('')
    setOutcome(null)
    setAttempt((n) => n + 1)
  }
  const busy = outcome === null
  const options = applyOptions(run.request.action, run.scope)

  return (
    <div className="flex flex-col gap-4 p-5">
      {outcome?.ok === false ? (
        <div className="rounded-lg border border-border bg-muted/40 p-4 text-sm">
          <p className="font-medium text-foreground">{outcome.message}</p>
          {outcome.reason === 'limit' && (
            <p className="mt-1 text-muted-foreground">
              No Pro são 50 pedidos por mês; com a assinatura de IA, 500.{' '}
              <button type="button" onClick={openPro} className="font-medium text-primary hover:underline">
                Ver planos
              </button>
            </p>
          )}
        </div>
      ) : outcome?.ok && outcome.kind === 'tasks' ? (
        outcome.items.length === 0 ? (
          <p className="text-sm text-muted-foreground">A IA não encontrou tarefas nesta nota.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {outcome.items.map((item, i) => (
              <li key={i}>
                <label className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-sm hover:bg-muted">
                  <input
                    type="checkbox"
                    checked={picked.has(i)}
                    onChange={() =>
                      setPicked((prev) => {
                        const next = new Set(prev)
                        if (next.has(i)) next.delete(i)
                        else next.add(i)
                        return next
                      })
                    }
                    className="size-4 accent-[var(--primary)]"
                  />
                  <span className="flex-1">{item.title}</span>
                  {item.due && <span className="text-xs text-muted-foreground">{dueLabel(item.due)}</span>}
                </label>
              </li>
            ))}
          </ul>
        )
      ) : (
        <div
          ref={scroller}
          className="max-h-[50dvh] min-h-24 overflow-y-auto rounded-lg border border-border bg-background p-4 text-sm leading-relaxed whitespace-pre-wrap text-foreground"
          aria-live="polite"
        >
          {text || <span className="animate-pulse text-muted-foreground">Pensando…</span>}
          {busy && text && <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-primary/60 align-text-bottom" />}
        </div>
      )}

      {outcome?.ok && outcome.kind === 'text' && outcome.truncated && (
        <p className="text-xs text-muted-foreground">A resposta ficou longa demais e foi cortada no fim.</p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {outcome?.ok && (
          <span className="mr-auto text-xs text-muted-foreground tabular-nums">
            {outcome.used} de {outcome.limit} pedidos neste mês
          </span>
        )}
        {(outcome?.ok === false || (outcome?.ok && outcome.kind === 'text')) && (
          <button
            type="button"
            onClick={retry}
            className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted"
          >
            <RotateCcw size={13} /> Tentar de novo
          </button>
        )}
        {outcome?.ok && outcome.kind === 'text' && (
          <>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(outcome.text).then(() => {
                  setCopied(true)
                  setTimeout(() => setCopied(false), 1500)
                })
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted"
            >
              {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? 'Copiado' : 'Copiar'}
            </button>
            {options.map((how, i) => (
              <button
                key={how}
                type="button"
                onClick={() => {
                  onApply(outcome.text, how)
                  onClose()
                }}
                className={cn(
                  'rounded-md px-3 py-1.5 text-sm font-medium',
                  i === 0 ? 'bg-primary text-primary-foreground hover:opacity-90' : 'border border-border hover:bg-muted'
                )}
              >
                {APPLY_LABEL[how]}
              </button>
            ))}
          </>
        )}
        {outcome?.ok && outcome.kind === 'tasks' && outcome.items.length > 0 && (
          <button
            type="button"
            disabled={picked.size === 0}
            onClick={() => {
              onCreateTasks(outcome.items.filter((_, i) => picked.has(i)))
              onClose()
            }}
            className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            Criar {picked.size} {picked.size === 1 ? 'tarefa' : 'tarefas'}
          </button>
        )}
      </div>
      <p className="text-[11px] text-muted-foreground">
        O texto vai para a IA (Claude, da Anthropic) só para gerar a resposta. Confira antes de usar: a IA pode errar.
      </p>
    </div>
  )
}
