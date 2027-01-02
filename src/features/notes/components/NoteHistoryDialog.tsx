'use client'

import { useEffect, useMemo, useState } from 'react'
import type { JSONContent } from '@tiptap/react'
import { ArrowLeft, History, Lock, RotateCcw } from 'lucide-react'

import AppDialog from '@/components/ui/app-dialog'
import { usePlan } from '@/features/pro/plan-context'
import { cn } from '@/lib/utils'
import { docToHtml } from '../export/html'
import { getNoteVersion, listNoteVersions, saveVersionNow } from '../server/version-actions'
import { FREE_HISTORY_DAYS, VERSION_GAP_MINUTES, type NoteVersionSummary } from '../versions'

const dayLabel = (d: Date) => {
  const today = new Date()
  const y = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1)
  const same = (a: Date, b: Date) => a.toDateString() === b.toDateString()
  if (same(d, today)) return 'Hoje'
  if (same(d, y)) return 'Ontem'
  return d.toLocaleDateString('pt-BR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: d.getFullYear() === today.getFullYear() ? undefined : 'numeric',
  })
}
const timeLabel = (d: Date) => d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; versions: NoteVersionSummary[]; olderHidden: number }

/**
 * Histórico de versões da nota: lista à esquerda (por dia), prévia à direita e
 * "Restaurar esta versão". Restaurar guarda antes o que está no editor, então nada se perde.
 */
type HistoryProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  noteId: string
  getCurrentContent: () => JSONContent | null
  onRestore: (content: JSONContent, createdAt: Date) => void
}

export default function NoteHistoryDialog(props: HistoryProps) {
  const { open, onOpenChange } = props
  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      size="xl"
      title={
        <span className="flex items-center gap-2">
          <History size={16} className="text-primary" /> Histórico de versões
        </span>
      }
      description={`Uma cópia é guardada quando você volta a editar a nota depois de ${VERSION_GAP_MINUTES} minutos.`}
    >
      {/* Montado só aberto: cada abertura recarrega a lista do zero. */}
      {open && <HistoryBody {...props} />}
    </AppDialog>
  )
}

function HistoryBody({ onOpenChange, noteId, getCurrentContent, onRestore }: HistoryProps) {
  const { openPro } = usePlan()
  const [state, setState] = useState<State>({ status: 'loading' })
  const [selected, setSelected] = useState<string | null>(null)
  const [preview, setPreview] = useState<{
    id: string
    content: JSONContent
    createdAt: Date
  } | null>(null)
  const [restoring, setRestoring] = useState(false)

  useEffect(() => {
    let alive = true
    listNoteVersions({ noteId })
      .then((r) => {
        if (!alive) return
        if (!r.ok) return setState({ status: 'error', message: r.message })
        setState({
          status: 'ready',
          versions: r.versions.map((v) => ({
            ...v,
            createdAt: new Date(v.createdAt),
          })),
          olderHidden: r.olderHidden,
        })
        // No computador, já mostra a mais recente.
        if (r.versions[0] && window.matchMedia('(min-width: 768px)').matches) setSelected(r.versions[0].id)
      })
      .catch(
        () =>
          alive &&
          setState({
            status: 'error',
            message: 'Sem conexão. O histórico precisa de internet.',
          })
      )
    return () => {
      alive = false
    }
  }, [noteId])

  useEffect(() => {
    if (!selected) return
    let alive = true
    getNoteVersion({ noteId, versionId: selected })
      .then((r) => {
        if (alive && r.ok)
          setPreview({
            id: selected,
            content: r.content,
            createdAt: new Date(r.createdAt),
          })
      })
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [selected, noteId])

  const groups = useMemo(() => {
    if (state.status !== 'ready') return []
    const out: { label: string; items: NoteVersionSummary[] }[] = []
    for (const v of state.versions) {
      const label = dayLabel(v.createdAt)
      const last = out[out.length - 1]
      if (last?.label === label) last.items.push(v)
      else out.push({ label, items: [v] })
    }
    return out
  }, [state])

  const html = useMemo(
    () => (preview ? docToHtml(preview.content, { imageUrl: (id) => `/api/images/${id}` }) : ''),
    [preview]
  )

  async function restore() {
    if (!preview) return
    setRestoring(true)
    try {
      // Guarda o que está no editor agora (pode ter edição ainda não sincronizada).
      const current = getCurrentContent()
      await saveVersionNow(current ? { noteId, content: current } : { noteId })
      onRestore(preview.content, preview.createdAt)
      onOpenChange(false)
    } catch {
      setState({
        status: 'error',
        message: 'Sem conexão: não foi possível restaurar agora.',
      })
    } finally {
      setRestoring(false)
    }
  }

  return (
    <div className="grid h-[min(70dvh,620px)] md:grid-cols-[240px_minmax(0,1fr)]">
      <div className={cn('min-h-0 overflow-y-auto border-border md:border-r', selected && 'hidden md:block')}>
        {state.status === 'loading' && <p className="p-5 text-sm text-muted-foreground">Carregando…</p>}
        {state.status === 'error' && <p className="p-5 text-sm text-destructive">{state.message}</p>}
        {state.status === 'ready' && state.versions.length === 0 && (
          <p className="p-5 text-sm text-muted-foreground">
            Ainda não há versões desta nota. Elas aparecem conforme você edita.
          </p>
        )}
        {groups.map((g) => (
          <div key={g.label} className="py-2">
            <p className="px-4 pb-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
              {g.label}
            </p>
            {g.items.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setSelected(v.id)}
                aria-current={selected === v.id}
                className={cn(
                  'flex w-full flex-col items-start gap-0.5 px-4 py-2 text-left text-sm hover:bg-muted',
                  selected === v.id && 'bg-primary/10 text-foreground'
                )}
              >
                <span className="font-medium tabular-nums">{timeLabel(v.createdAt)}</span>
                <span className="w-full truncate text-xs text-muted-foreground">
                  {v.title || 'Sem título'} · {v.wordCount} {v.wordCount === 1 ? 'palavra' : 'palavras'}
                </span>
              </button>
            ))}
          </div>
        ))}
        {state.status === 'ready' && state.olderHidden > 0 && (
          <div className="m-3 rounded-lg border border-primary/30 bg-primary/5 p-3 text-xs">
            <p className="flex items-center gap-1.5 font-medium text-foreground">
              <Lock size={12} /> Mais {state.olderHidden}{' '}
              {state.olderHidden === 1 ? 'versão antiga' : 'versões antigas'}
            </p>
            <p className="mt-1 text-muted-foreground">
              No plano grátis o histórico mostra {FREE_HISTORY_DAYS} dias. No Pro, vai até 1 ano.
            </p>
            <button type="button" onClick={openPro} className="mt-2 font-medium text-primary hover:underline">
              Ver o Pro
            </button>
          </div>
        )}
      </div>

      <div className={cn('flex min-h-0 flex-col', !selected && 'hidden md:flex')}>
        {selected ? (
          <>
            <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2.5">
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground md:hidden"
              >
                <ArrowLeft size={14} /> Versões
              </button>
              <span className="hidden text-xs text-muted-foreground md:inline">
                {preview ? `${dayLabel(preview.createdAt)}, ${timeLabel(preview.createdAt)}` : ' '}
              </span>
              <button
                type="button"
                onClick={() => void restore()}
                disabled={!preview || restoring}
                className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
              >
                <RotateCcw size={13} />
                {restoring ? 'Restaurando…' : 'Restaurar esta versão'}
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
              {preview?.id === selected ? (
                <article
                  className="ProseMirror tiptap pointer-events-none min-h-0 select-text"
                  // Seguro: docToHtml escapa todo texto e atributo (o mesmo da nota compartilhada).
                  dangerouslySetInnerHTML={{ __html: html }}
                />
              ) : (
                <p className="text-sm text-muted-foreground">Carregando…</p>
              )}
            </div>
          </>
        ) : (
          <p className="m-auto p-6 text-sm text-muted-foreground">Escolha uma versão para ver como estava.</p>
        )}
      </div>
    </div>
  )
}
