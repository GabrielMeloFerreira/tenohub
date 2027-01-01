'use client'

import { useEffect, useState } from 'react'
import { CalendarClock, KeyRound, Lock } from 'lucide-react'

import { DatePicker } from '@/components/ui/date-picker'
import { Select } from '@/components/ui/select'
import { usePlan, useRequirePro } from '@/features/pro/plan-context'
import ProBadge from '@/features/appearance/components/ProBadge'
import { getShareOptions, setShareOptions, type ShareOptions } from '../server/share-actions'

type Expiry = 'never' | '1' | '7' | '30' | 'date'

const EXPIRY_OPTIONS: { value: Expiry; label: string }[] = [
  { value: 'never', label: 'Sem validade' },
  { value: '1', label: '1 dia' },
  { value: '7', label: '7 dias' },
  { value: '30', label: '30 dias' },
  { value: 'date', label: 'Até uma data…' },
]

const endOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59)
const expiryLabel = (d: Date) =>
  d.toLocaleString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

/**
 * Senha e validade do link (Pro), dentro do popover de compartilhar. Sem Pro, aparecem
 * com cadeado e levam à tela do Pro.
 */
export default function ShareProtection({ noteId, online }: { noteId: string; online: boolean }) {
  const { isPro } = usePlan()
  const requirePro = useRequirePro()
  const [options, setOptions] = useState<ShareOptions | null>(null)
  const [editingPassword, setEditingPassword] = useState(false)
  const [password, setPassword] = useState('')
  const [expiry, setExpiry] = useState<Expiry>('never')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!isPro || !online) return
    let alive = true
    getShareOptions({ noteId })
      .then((r) => {
        if (!alive || !r.ok) return
        setOptions({ hasPassword: r.hasPassword, expiresAt: r.expiresAt ? new Date(r.expiresAt) : null })
        setExpiry(r.expiresAt ? 'date' : 'never')
      })
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [noteId, isPro, online])

  async function save(patch: { password?: string | null; expiresAt?: Date | null }) {
    setBusy(true)
    setError(null)
    try {
      const r = await setShareOptions({ noteId, ...patch })
      if (!r.ok) return setError(r.message)
      setOptions({ hasPassword: r.hasPassword, expiresAt: r.expiresAt ? new Date(r.expiresAt) : null })
      setEditingPassword(false)
      setPassword('')
    } catch {
      setError('Sem conexão. Tente de novo.')
    } finally {
      setBusy(false)
    }
  }

  function pickExpiry(value: Expiry) {
    setExpiry(value)
    if (value === 'never') void save({ expiresAt: null })
    else if (value !== 'date') void save({ expiresAt: endOfDay(new Date(Date.now() + Number(value) * 86_400_000)) })
  }

  if (!isPro) {
    return (
      <button
        type="button"
        onClick={() => requirePro('Senha e validade do link')}
        className="flex w-full items-center gap-2 rounded-lg border border-dashed border-border px-3 py-2 text-left text-xs text-muted-foreground hover:bg-muted"
      >
        <Lock size={13} className="shrink-0" />
        <span className="flex-1">Proteger com senha ou definir validade</span>
        <ProBadge />
      </button>
    )
  }

  const disabled = busy || !online || !options

  return (
    <div className="flex flex-col gap-2.5 rounded-lg border border-border p-3">
      <div className="flex items-center gap-2 text-xs">
        <KeyRound size={13} className="shrink-0 text-muted-foreground" />
        {editingPassword ? (
          <form
            className="flex min-w-0 flex-1 items-center gap-1.5"
            onSubmit={(e) => {
              e.preventDefault()
              void save({ password })
            }}
          >
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoFocus
              autoComplete="new-password"
              placeholder="Nova senha"
              aria-label="Nova senha do link"
              className="min-w-0 flex-1 rounded-md border border-border bg-background px-2 py-1 text-xs outline-none focus-visible:border-ring"
            />
            <button
              type="submit"
              disabled={disabled || password.length < 4}
              className="rounded-md bg-primary px-2 py-1 font-medium text-primary-foreground disabled:opacity-50"
            >
              Salvar
            </button>
            <button type="button" onClick={() => setEditingPassword(false)} className="px-1 text-muted-foreground hover:text-foreground">
              Cancelar
            </button>
          </form>
        ) : options?.hasPassword ? (
          <>
            <span className="flex-1 font-medium text-foreground">Protegida por senha</span>
            <button type="button" disabled={disabled} onClick={() => setEditingPassword(true)} className="text-primary hover:underline disabled:opacity-50">
              Trocar
            </button>
            <button type="button" disabled={disabled} onClick={() => void save({ password: null })} className="text-destructive hover:underline disabled:opacity-50">
              Tirar
            </button>
          </>
        ) : (
          <>
            <span className="flex-1 text-muted-foreground">Sem senha</span>
            <button type="button" disabled={disabled} onClick={() => setEditingPassword(true)} className="font-medium text-primary hover:underline disabled:opacity-50">
              Definir senha
            </button>
          </>
        )}
      </div>

      <div className="flex items-center gap-2 text-xs">
        <CalendarClock size={13} className="shrink-0 text-muted-foreground" />
        <Select
          aria-label="Validade do link"
          size="sm"
          value={expiry}
          onValueChange={pickExpiry}
          options={EXPIRY_OPTIONS}
          disabled={disabled}
          className="min-w-0 flex-1"
        />
        {expiry === 'date' && (
          <DatePicker
            variant="chip"
            clearable={false}
            aria-label="Último dia do link"
            value={options?.expiresAt ?? null}
            onChange={(d) => d && void save({ expiresAt: endOfDay(d) })}
          />
        )}
      </div>
      {options?.expiresAt && (
        <p className="text-[11px] text-muted-foreground">O link para de abrir em {expiryLabel(options.expiresAt)}.</p>
      )}
      {error && <p className="text-[11px] text-destructive">{error}</p>}
    </div>
  )
}
