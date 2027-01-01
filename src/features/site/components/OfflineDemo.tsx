'use client'

import { useEffect, useState } from 'react'
import { ArrowUp, Check, CloudOff, Flag, Plus } from 'lucide-react'

import { formatDue } from '@/features/tasks/dates'
import { priorityMeta } from '@/features/tasks/model'
import { parseQuickTask } from '@/features/tasks/quick-add'
import { cn } from '@/lib/utils'
import { useHydrated } from '@/lib/use-hydrated'

type DemoTask = { id: number; title: string; due: string | null; priority: number; done: boolean; synced: boolean }

const START: DemoTask[] = [
  { id: 1, title: 'Pagar a conta de luz', due: 'Hoje', priority: 4, done: false, synced: true },
  { id: 2, title: 'Responder a Carla', due: 'Amanhã', priority: 0, done: false, synced: true },
]
const SUGGESTIONS = ['Comprar gelo sexta !alta', 'Ligar para o contador amanhã', 'Renovar o seguro 25/12']
/** Quantas tarefas cabem no cartão sem ele crescer. */
const MAX_TASKS = 5
/** Tempo para "enviar" cada item da fila. */
const SYNC_MS = 550

/**
 * Demonstração do uso offline. A leitura do texto ("sexta !alta") é a do app
 * (parseQuickTask); a conexão e a fila são de mentira e nada sai da página.
 */
export default function OfflineDemo() {
  const [online, setOnline] = useState(true)
  const [tasks, setTasks] = useState(START)
  const [text, setText] = useState(SUGGESTIONS[0])
  const hydrated = useHydrated()

  const queued = tasks.filter((t) => !t.synced).length

  // Com conexão, a fila sobe uma de cada vez, na ordem em que entrou.
  useEffect(() => {
    if (!online || queued === 0) return
    const timer = setTimeout(() => {
      setTasks((list) => {
        const next = list.find((t) => !t.synced)
        return list.map((t) => (t === next ? { ...t, synced: true } : t))
      })
    }, SYNC_MS)
    return () => clearTimeout(timer)
  }, [online, queued, tasks])

  // O prazo depende do relógio do aparelho: só depois da hidratação.
  const parsed = hydrated && text.trim() ? parseQuickTask(text) : null

  function add(event: React.FormEvent) {
    event.preventDefault()
    if (!text.trim()) return
    const { title, dueAt, priority } = parseQuickTask(text)
    setTasks((list) => [
      ...list.slice(1 - MAX_TASKS),
      {
        id: Math.max(...list.map((t) => t.id)) + 1,
        title,
        due: dueAt ? formatDue(dueAt) : null,
        priority: priority ?? 0,
        done: false,
        synced: false,
      },
    ])
    setText(SUGGESTIONS[(SUGGESTIONS.indexOf(text) + 1) % SUGGESTIONS.length])
  }

  const toggleDone = (id: number) =>
    setTasks((list) => list.map((t) => (t.id === id ? { ...t, done: !t.done, synced: false } : t)))

  const status = !online
    ? queued === 0
      ? 'Sem internet'
      : `Sem internet, ${queued} na fila`
    : queued > 0
      ? 'Sincronizando…'
      : 'Sincronizado'

  return (
    <div
      className={cn(
        'grid items-center gap-10 rounded-3xl px-5 py-12 transition-colors duration-500 sm:px-10 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:py-16 lg:gap-16 lg:px-16',
        online ? 'bg-muted text-foreground' : 'bg-[#1d1b18] text-[#f4f1ec]'
      )}
    >
      <div>
        <h2 className="text-4xl font-semibold tracking-[-0.03em] sm:text-5xl">Caiu a internet? Continue.</h2>
        <p
          className={cn(
            'mt-5 text-lg leading-relaxed transition-colors duration-500',
            online ? 'text-muted-foreground' : 'text-[#bdb6ab]'
          )}
        >
          Tudo fica guardado no aparelho. O que você faz sem conexão entra numa fila e sobe na ordem certa quando ela
          volta. Pode até fechar o app no meio: ele retoma na próxima vez que você abrir.
        </p>

        <label className="mt-8 inline-flex min-h-11 cursor-pointer items-center gap-4">
          <input
            type="checkbox"
            role="switch"
            checked={online}
            onChange={(e) => setOnline(e.target.checked)}
            className="peer sr-only"
          />
          <span
            aria-hidden
            className={cn(
              'flex h-8 w-14 items-center rounded-full p-1 transition-colors duration-300 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-ring',
              online ? 'bg-[#2f8f5b]' : 'bg-white/25'
            )}
          >
            <span
              className={cn(
                'size-6 rounded-full bg-white shadow-sm transition-transform duration-300 ease-out-soft',
                online && 'translate-x-6'
              )}
            />
          </span>
          <span className="text-base font-medium">{online ? 'Internet ligada' : 'Internet desligada'}</span>
        </label>
        <p className={cn('mt-3 text-sm transition-colors duration-500', online ? 'text-muted-foreground' : 'text-[#bdb6ab]')}>
          Desligue, adicione uma tarefa e ligue de novo. É uma demonstração: nada sai desta página.
        </p>
      </div>

      <div className="rounded-2xl border border-black/10 bg-white p-4 text-foreground shadow-[0_24px_60px_-24px_rgb(60_45_25/0.35)] sm:p-5">
        <form onSubmit={add} className="flex items-center gap-2 rounded-xl border border-border py-1.5 pr-1.5 pl-3 focus-within:border-ring">
          <Plus size={16} aria-hidden className="hidden shrink-0 text-muted-foreground sm:block" />
          {/* 16px no celular: abaixo disso o iPhone dá zoom ao focar. */}
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            aria-label="Nova tarefa"
            placeholder="Nova tarefa"
            maxLength={80}
            className="min-h-9 w-full min-w-0 bg-transparent text-base outline-none sm:text-[15px]"
          />
          <button
            type="submit"
            disabled={!text.trim()}
            className="grid min-h-10 min-w-10 shrink-0 place-items-center rounded-lg bg-primary text-sm font-medium text-primary-foreground transition-opacity disabled:opacity-40 sm:px-3.5"
          >
            <ArrowUp size={18} aria-hidden className="sm:hidden" />
            <span className="sr-only sm:not-sr-only">Adicionar</span>
          </button>
        </form>

        <p className="flex min-h-9 flex-wrap items-center gap-x-3 px-3 py-1.5 text-[13px] text-muted-foreground">
          {parsed && parsed.matched.length > 0 ? (
            <>
              <span>Entendi:</span>
              {parsed.dueAt && <span className="font-medium text-foreground">prazo {formatDue(parsed.dueAt).toLowerCase()}</span>}
              {parsed.priority !== null && <Priority value={parsed.priority} />}
            </>
          ) : (
            <span>Escreva com o prazo junto, como “sexta” ou “25/12”.</span>
          )}
        </p>

        <ul className="mt-1 min-h-[280px]">
          {tasks.map((task) => (
            <li key={task.id} className="flex animate-rise items-center gap-3 border-t border-border py-1.5 first:border-t-0">
              <button
                type="button"
                role="checkbox"
                aria-checked={task.done}
                aria-label={`Concluir: ${task.title}`}
                onClick={() => toggleDone(task.id)}
                className="-ml-1 grid size-11 shrink-0 place-items-center"
              >
                <span
                  className={cn(
                    'grid size-5 place-items-center rounded-full border transition-colors',
                    task.done ? 'border-primary bg-primary text-white' : 'border-[#b9b3a8]'
                  )}
                >
                  {task.done && <Check size={12} strokeWidth={3} aria-hidden />}
                </span>
              </button>
              <div className="min-w-0 flex-1">
                <p className={cn('truncate text-[15px]', task.done && 'text-muted-foreground line-through')}>{task.title}</p>
                {(task.due || task.priority > 0) && (
                  <p className="flex gap-3 text-xs text-muted-foreground">
                    {task.due}
                    {task.priority > 0 && <Priority value={task.priority} />}
                  </p>
                )}
              </div>
              {!task.synced && (
                <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
                  {online ? 'Enviando' : 'Na fila'}
                  {!online && <CloudOff size={13} aria-hidden />}
                </span>
              )}
            </li>
          ))}
        </ul>

        <p role="status" className="flex items-center gap-2 border-t border-border pt-3 text-[13px] text-muted-foreground">
          <span
            className={cn(
              'size-2 rounded-full transition-colors',
              !online ? 'bg-[#a39c90]' : queued > 0 ? 'bg-amber-500' : 'bg-emerald-500'
            )}
          />
          {status}
        </p>
      </div>
    </div>
  )
}

/** A bandeira tem a cor do app; o texto fica escuro, porque a cor sozinha não dá contraste. */
function Priority({ value }: { value: number }) {
  const meta = priorityMeta(value)
  return (
    <span className="inline-flex items-center gap-1 font-medium text-foreground">
      <Flag size={11} fill="currentColor" aria-hidden className={meta.text} />
      {meta.label}
    </span>
  )
}
