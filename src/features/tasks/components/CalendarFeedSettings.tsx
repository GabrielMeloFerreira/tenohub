'use client'

import { useEffect, useState } from 'react'
import { Check, Copy, ExternalLink, Lock, RefreshCw, Unplug } from 'lucide-react'

import ProBadge from '@/features/appearance/components/ProBadge'
import { usePlan } from '@/features/pro/plan-context'
import { useOnlineStatus } from '@/lib/use-online-status'
import { feedPath } from '../calendar-feed'
import { disableCalendarFeed, enableCalendarFeed, getCalendarFeed } from '../server/calendar-feed-actions'

const timezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Sao_Paulo'

/**
 * Configurações › Calendário em outros apps: link .ics secreto para assinar no Google
 * Agenda, Apple Calendário ou Outlook, com atalhos de "adicionar" em cada um.
 */
export default function CalendarFeedSettings() {
  const { isPro, openPro } = usePlan()
  const online = useOnlineStatus()
  const [token, setToken] = useState<string | null | undefined>(undefined)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isPro) return
    let alive = true
    getCalendarFeed()
      .then((r) => alive && r.ok && setToken(r.token))
      .catch(() => alive && setToken(null))
    return () => {
      alive = false
    }
  }, [isPro])

  async function run(fn: () => Promise<{ ok: boolean; message?: string; token?: string | null }>) {
    setBusy(true)
    setError(null)
    try {
      const r = await fn()
      if (!r.ok) setError(r.message ?? 'Não foi possível agora.')
      else setToken(r.token ?? null)
    } catch {
      setError('Sem conexão. Tente de novo.')
    } finally {
      setBusy(false)
    }
  }

  if (!isPro) {
    return (
      <div className="flex flex-col gap-3 rounded-xl border border-dashed border-border p-4 text-sm">
        <p className="flex items-center gap-2 font-medium text-foreground">
          <Lock size={15} /> Veja eventos e tarefas no Google Agenda, Apple ou Outlook <ProBadge />
        </p>
        <p className="text-muted-foreground">
          Um link que mantém seu calendário do Tenohub aparecendo no app de calendário que você já usa, no celular e no
          computador.
        </p>
        <button type="button" onClick={openPro} className="self-start font-medium text-primary hover:underline">
          Ver o Pro
        </button>
      </div>
    )
  }

  const url = token ? `${window.location.origin}${feedPath(token)}` : ''
  const webcal = url.replace(/^https?:/, 'webcal:')

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      ;(document.getElementById('feed-url') as HTMLInputElement | null)?.select()
    }
  }

  return (
    <div className="flex flex-col gap-4 text-sm">
      {token === undefined ? (
        <p className="text-muted-foreground">Carregando…</p>
      ) : token === null ? (
        <div className="flex flex-col items-start gap-3">
          <p className="text-muted-foreground">
            Crie um link secreto e adicione no seu app de calendário. Eventos (com as repetições) e tarefas com prazo
            aparecem lá e se atualizam sozinhos.
          </p>
          <button
            type="button"
            disabled={busy || !online}
            onClick={() => void run(() => enableCalendarFeed({ timezone: timezone() }))}
            className="rounded-md bg-primary px-3 py-2 font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            {busy ? 'Criando…' : 'Criar link do calendário'}
          </button>
        </div>
      ) : (
        <>
          <div className="flex items-center gap-1.5">
            <input
              id="feed-url"
              readOnly
              value={url}
              onFocus={(e) => e.currentTarget.select()}
              aria-label="Link do calendário"
              className="min-w-0 flex-1 rounded-md border border-border bg-background px-2.5 py-2 text-xs text-foreground outline-none focus-visible:border-ring"
            />
            <button
              type="button"
              onClick={() => void copy()}
              className="inline-flex shrink-0 items-center gap-1 rounded-md bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:opacity-90"
            >
              {copied ? <Check size={13} /> : <Copy size={13} />}
              {copied ? 'Copiado' : 'Copiar'}
            </button>
          </div>

          <div className="grid gap-2 sm:grid-cols-3">
            <AddLink
              href={`https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}`}
              label="Google Agenda"
            />
            <AddLink href={webcal} label="Apple Calendário" />
            <AddLink
              href={`https://outlook.live.com/calendar/0/addfromweb?url=${encodeURIComponent(url)}&name=Tenohub`}
              label="Outlook"
            />
          </div>

          <ul className="flex list-disc flex-col gap-1 pl-5 text-xs text-muted-foreground">
            <li>Os apps de calendário buscam as mudanças de tempos em tempos (o Google pode levar algumas horas).</li>
            <li>É só leitura: edite no Tenohub. Tarefas aparecem no dia do prazo com ☐.</li>
            <li>Quem tiver o link vê seu calendário. Se ele vazar, gere outro.</li>
          </ul>

          <div className="flex flex-wrap gap-2 border-t border-border pt-3">
            <button
              type="button"
              disabled={busy || !online}
              onClick={() => void run(() => enableCalendarFeed({ timezone: timezone(), rotate: true }))}
              className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1.5 text-xs hover:bg-muted disabled:opacity-50"
            >
              <RefreshCw size={13} /> Gerar outro link
            </button>
            <button
              type="button"
              disabled={busy || !online}
              onClick={() => void run(async () => ({ ...(await disableCalendarFeed()), token: null }))}
              className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs text-destructive hover:bg-destructive/10 disabled:opacity-50"
            >
              <Unplug size={13} /> Desligar o link
            </button>
          </div>
        </>
      )}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  )
}

function AddLink({ href, label }: { href: string; label: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-medium hover:bg-muted"
    >
      <ExternalLink size={13} /> {label}
    </a>
  )
}
