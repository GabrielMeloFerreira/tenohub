'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Eye, EyeOff, Lock } from 'lucide-react'

import { unlockSharedNote } from '@/features/notes/server/share-actions'

/** Senha da nota compartilhada: certa, a página recarrega já liberada (cookie do link). */
export default function PasswordForm({ token }: { token: string }) {
  const router = useRouter()
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    startTransition(async () => {
      try {
        const result = await unlockSharedNote({ token, password })
        if (result.ok) router.refresh()
        else setError(result.message)
      } catch {
        setError('Sem conexão. Tente de novo.')
      }
    })
  }

  return (
    <form onSubmit={submit} className="mt-5 flex flex-col gap-3">
      <label className="relative block">
        <span className="sr-only">Senha</span>
        <Lock size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground" />
        <input
          type={show ? 'text' : 'password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoFocus
          autoComplete="off"
          placeholder="Senha"
          className="w-full rounded-lg border border-border bg-background py-2.5 pr-10 pl-9 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
        />
        <button
          type="button"
          onClick={() => setShow((v) => !v)}
          aria-label={show ? 'Esconder a senha' : 'Mostrar a senha'}
          className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
        >
          {show ? <EyeOff size={15} /> : <Eye size={15} />}
        </button>
      </label>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending || !password}
        className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
      >
        {pending ? 'Conferindo…' : 'Abrir a nota'}
      </button>
    </form>
  )
}
