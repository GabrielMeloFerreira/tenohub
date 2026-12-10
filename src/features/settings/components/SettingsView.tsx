'use client'

import { useActionState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import { KeyRound, LogOut, Monitor, Moon, Sun } from 'lucide-react'

import UserAvatar from '@/components/layout/UserAvatar'
import { useIsMac } from '@/components/layout/NavSidebar'
import { authInputClass, Notice } from '@/features/auth/components/form'
import { useSignOut } from '@/features/auth/hooks/useSignOut'
import { updateProfile, type AuthState } from '@/features/auth/server/actions'
import { getTheme, setTheme, subscribeTheme, type Theme } from '@/lib/theme'
import { cn } from '@/lib/utils'

interface SettingsViewProps {
  user: { name: string; email: string; avatarUrl: string | null }
}

const themes: { value: Theme; label: string; icon: typeof Sun }[] = [
  { value: 'dark', label: 'Escuro', icon: Moon },
  { value: 'light', label: 'Claro', icon: Sun },
  { value: 'system', label: 'Sistema', icon: Monitor },
]

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-b border-border py-6 last:border-b-0">
      <h3 className="mb-3 text-sm font-semibold text-foreground">{title}</h3>
      {children}
    </section>
  )
}

export default function SettingsView({ user }: SettingsViewProps) {
  const theme = useSyncExternalStore(subscribeTheme, getTheme, () => 'dark' as Theme)
  const [state, formAction, pending] = useActionState<AuthState, FormData>(updateProfile, null)
  const { signOut, pending: signingOut } = useSignOut()
  const mac = useIsMac()
  const mod = mac ? '⌘' : 'Ctrl'

  const shortcuts = [
    [`${mod} K`, 'Buscar'],
    [`${mod} Alt N`, 'Nova nota'],
    [`${mod} B`, 'Mostrar/esconder a barra lateral'],
    ['Esc', 'Sair do modo foco'],
    ['F2', 'Renomear a pasta ou tag selecionada'],
  ]

  return (
    <div className="min-w-0 flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-2xl px-4 py-6 md:px-8">
        <h2 className="text-lg font-semibold text-foreground">Configurações</h2>

        <Section title="Perfil">
          <div className="mb-4 flex items-center gap-3">
            <UserAvatar name={user.name} avatarUrl={user.avatarUrl} className="size-12" />
            <div className="min-w-0 text-sm">
              <p className="truncate font-medium text-foreground">{user.name}</p>
              <p className="truncate text-muted-foreground">{user.email}</p>
            </div>
          </div>
          <form action={formAction} className="flex max-w-sm flex-col gap-2">
            <label htmlFor="profile-name" className="text-xs text-muted-foreground">
              Nome de exibição
            </label>
            <div className="flex gap-2">
              <input
                id="profile-name"
                name="name"
                defaultValue={user.name}
                required
                maxLength={80}
                className={cn(authInputClass, 'min-w-0 flex-1')}
              />
              <button
                type="submit"
                disabled={pending}
                className="rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
              >
                {pending ? 'Salvando…' : 'Salvar'}
              </button>
            </div>
            <Notice
              notice={
                state?.error
                  ? { type: 'error', text: state.error }
                  : state?.success
                    ? { type: 'success', text: state.success }
                    : null
              }
            />
          </form>
        </Section>

        <Section title="Aparência">
          <div role="radiogroup" aria-label="Tema" className="inline-flex rounded-md border border-border p-0.5">
            {themes.map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={theme === value}
                onClick={() => setTheme(value)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-sm transition-colors',
                  theme === value
                    ? 'bg-muted font-medium text-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <Icon size={14} />
                {label}
              </button>
            ))}
          </div>
        </Section>

        <Section title="Segurança">
          <Link
            href="/reset-password"
            className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm text-foreground hover:bg-muted"
          >
            <KeyRound size={14} />
            Alterar senha
          </Link>
          <p className="mt-2 text-xs text-muted-foreground">
            Depois de alterar, você entra de novo com a nova senha.
          </p>
        </Section>

        <Section title="Atalhos de teclado">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            {shortcuts.map(([keys, label]) => (
              <div key={keys} className="contents">
                <dt>
                  <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-sans text-xs">
                    {keys}
                  </kbd>
                </dt>
                <dd className="text-muted-foreground">{label}</dd>
              </div>
            ))}
          </dl>
        </Section>

        <Section title="Sessão">
          <button
            type="button"
            onClick={() => void signOut()}
            disabled={signingOut}
            className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm text-destructive hover:bg-destructive/10 disabled:opacity-50"
          >
            <LogOut size={14} />
            {signingOut ? 'Saindo…' : 'Sair desta conta'}
          </button>
          <p className="mt-2 text-xs text-muted-foreground">
            Ao sair, as notas guardadas neste navegador para uso offline são apagadas.
          </p>
        </Section>
      </div>
    </div>
  )
}
