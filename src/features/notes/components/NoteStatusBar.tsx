'use client'

import { useSyncExternalStore } from 'react'
import { useIsMutating, useMutationState } from '@tanstack/react-query'
import { CloudOff, Maximize2, Minimize2, RefreshCw, TriangleAlert } from 'lucide-react'

import { cn } from '@/lib/utils'
import { useOnlineStatus } from '@/lib/use-online-status'
import { saveQueue } from '../sync/save-queue'
import { formatCount } from '../utils'
import { getStatelessButtonClass } from '../styles'

interface NoteStatusBarProps {
  wordCount: number
  charCount: number
  focusMode: boolean
  onToggleFocusMode: () => void
}

function useQueuedSaves() {
  return useSyncExternalStore(
    saveQueue.subscribe,
    () => saveQueue.size,
    () => 0
  )
}

export default function NoteStatusBar({
  wordCount,
  charCount,
  focusMode,
  onToggleFocusMode,
}: NoteStatusBarProps) {
  const inFlight = useIsMutating()
  const queued = useQueuedSaves()
  // Alguma escrita já falhou e está esperando para tentar de novo?
  const retrying = useMutationState({
    filters: { status: 'pending' },
    select: (m) => m.state.failureCount,
  }).some((count) => count > 0)
  const online = useOnlineStatus()
  const pending = inFlight + queued

  let label = 'Sincronizado'
  let tone = 'text-muted-foreground'
  let dot = 'bg-emerald-500'
  let StatusIcon: typeof RefreshCw | null = null

  if (!online) {
    StatusIcon = CloudOff
    label = pending > 0 ? `Offline · ${pending} pendente${pending > 1 ? 's' : ''}` : 'Offline'
    tone = 'text-amber-500'
    dot = 'bg-amber-500'
  } else if (retrying) {
    StatusIcon = TriangleAlert
    label = 'Sem resposta do servidor · tentando de novo…'
    tone = 'text-amber-500'
    dot = 'bg-amber-500'
  } else if (pending > 0) {
    StatusIcon = RefreshCw
    label = 'Salvando…'
    tone = 'text-blue-400'
    dot = 'bg-blue-400'
  }

  const FocusIcon = focusMode ? Minimize2 : Maximize2

  return (
    <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-border px-3 py-1.5 text-xs text-muted-foreground">
      <div role="status" aria-live="polite" className={cn('inline-flex min-w-0 items-center gap-1.5', tone)}>
        <span className={cn('size-1.5 shrink-0 rounded-full', dot)} />
        {StatusIcon ? (
          <StatusIcon
            size={12}
            className={cn('shrink-0', online && !retrying && pending > 0 && 'animate-spin')}
          />
        ) : null}
        <span className="truncate">{label}</span>
      </div>

      <div className="inline-flex shrink-0 items-center gap-2">
        <span className="hidden sm:inline">
          {formatCount(wordCount)} {wordCount === 1 ? 'palavra' : 'palavras'}
          <span className="mx-1.5 text-border">·</span>
          {formatCount(charCount)} {charCount === 1 ? 'caractere' : 'caracteres'}
        </span>
        <button
          type="button"
          title={focusMode ? 'Sair do modo foco (Esc)' : 'Modo foco'}
          aria-label={focusMode ? 'Sair do modo foco' : 'Modo foco'}
          aria-pressed={focusMode}
          onClick={onToggleFocusMode}
          className={cn(getStatelessButtonClass(), 'hidden md:inline-flex')}
        >
          <FocusIcon size={14} />
        </button>
      </div>
    </footer>
  )
}
