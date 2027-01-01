'use client'

import { useState } from 'react'
import { ChevronLeft, Languages, ListChecks, PenLine, Scissors, SpellCheck, Sparkles, Wand2, WandSparkles } from 'lucide-react'

import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { usePlan } from '@/features/pro/plan-context'
import { cn } from '@/lib/utils'
import { AI_ACTION_LABELS, AI_LANGUAGES, type AiAction, type AiStatus } from '../catalog'
import { getAiStatus } from '../server/actions'

const ICONS: Record<AiAction, typeof Sparkles> = {
  summarize: Wand2,
  tasks: ListChecks,
  improve: WandSparkles,
  fix: SpellCheck,
  shorter: Scissors,
  continue: PenLine,
  translate: Languages,
  ask: Sparkles,
}

const MAIN: AiAction[] = ['summarize', 'tasks', 'improve', 'fix', 'shorter', 'continue']

/** Botão "IA" no topo da nota. Com texto selecionado, as ações valem para o trecho. */
export default function AiMenu({
  hasSelection,
  onRun,
}: {
  hasSelection: () => boolean
  onRun: (action: AiAction, opts?: { instruction?: string; language?: string }) => void
}) {
  const { openPro } = usePlan()
  const [open, setOpen] = useState(false)
  const [page, setPage] = useState<'main' | 'translate' | 'ask'>('main')
  const [instruction, setInstruction] = useState('')
  const [status, setStatus] = useState<AiStatus | null>(null)
  const [selection, setSelection] = useState(false)

  function go(action: AiAction, opts?: { instruction?: string; language?: string }) {
    setOpen(false)
    onRun(action, opts)
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (next) {
          setPage('main')
          setSelection(hasSelection())
          getAiStatus()
            .then((r) => r.ok && setStatus(r.status))
            .catch(() => undefined)
        }
      }}
    >
      <PopoverTrigger
        title="IA"
        aria-label="IA"
        className="ml-1 inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:px-2.5"
      >
        <Sparkles size={13} className="text-primary" />
        <span className="hidden sm:inline">IA</span>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 p-1.5">
        {page === 'main' && (
          <>
            <p className="px-2.5 pt-1.5 pb-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
              {selection ? 'Com o trecho selecionado' : 'Com a nota'}
            </p>
            {MAIN.filter((a) => !(selection && (a === 'tasks' || a === 'continue'))).map((action) => {
              const Icon = ICONS[action]
              return (
                <Item key={action} icon={<Icon size={15} />} onClick={() => go(action)}>
                  {AI_ACTION_LABELS[action]}
                </Item>
              )
            })}
            <Item icon={<Languages size={15} />} onClick={() => setPage('translate')} chevron>
              Traduzir
            </Item>
            <Item icon={<Sparkles size={15} />} onClick={() => setPage('ask')}>
              Pedir à IA…
            </Item>
            {status && (
              <div className="mt-1 border-t border-border px-2.5 pt-2 pb-1">
                {!status.configured ? (
                  <p className="text-[11px] text-muted-foreground">A IA ainda não foi ligada neste servidor.</p>
                ) : (
                  <>
                    <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                      <span>
                        {status.used} de {status.limit} pedidos neste mês
                      </span>
                      {status.source !== 'addon' && (
                        <button type="button" onClick={openPro} className="font-medium text-primary hover:underline">
                          Mais pedidos
                        </button>
                      )}
                    </div>
                    <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-muted">
                      <div
                        className={cn('h-full rounded-full', status.used >= status.limit ? 'bg-destructive' : 'bg-primary')}
                        style={{ width: `${Math.min(100, (status.used / Math.max(1, status.limit)) * 100)}%` }}
                      />
                    </div>
                  </>
                )}
              </div>
            )}
          </>
        )}

        {page === 'translate' && (
          <>
            <Back onClick={() => setPage('main')}>Traduzir para</Back>
            {AI_LANGUAGES.map((lang) => (
              <Item key={lang} onClick={() => go('translate', { language: lang })}>
                {lang[0].toUpperCase() + lang.slice(1)}
              </Item>
            ))}
          </>
        )}

        {page === 'ask' && (
          <form
            className="flex flex-col gap-2 p-1"
            onSubmit={(e) => {
              e.preventDefault()
              if (instruction.trim()) go('ask', { instruction: instruction.trim() })
            }}
          >
            <Back onClick={() => setPage('main')}>Pedir à IA</Back>
            <textarea
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              autoFocus
              rows={3}
              maxLength={1000}
              placeholder="Ex.: transforme em um e-mail educado para o cliente"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  e.currentTarget.form?.requestSubmit()
                }
              }}
              className="w-full resize-none rounded-md border border-border bg-background px-2.5 py-2 text-sm outline-none focus-visible:border-ring"
            />
            <button
              type="submit"
              disabled={!instruction.trim()}
              className="self-end rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground disabled:opacity-50"
            >
              Enviar
            </button>
          </form>
        )}
      </PopoverContent>
    </Popover>
  )
}

function Item({
  icon,
  chevron,
  onClick,
  children,
}: {
  icon?: React.ReactNode
  chevron?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-sm text-foreground hover:bg-muted"
    >
      {icon && <span className="text-muted-foreground">{icon}</span>}
      <span className="flex-1">{children}</span>
      {chevron && <ChevronLeft size={13} className="rotate-180 text-muted-foreground" />}
    </button>
  )
}

function Back({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-1.5 px-2 pt-1 pb-1.5 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase hover:text-foreground"
    >
      <ChevronLeft size={13} /> {children}
    </button>
  )
}
