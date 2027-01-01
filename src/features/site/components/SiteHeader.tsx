import Image from 'next/image'
import Link from 'next/link'

import { SignupButton } from './links'

const LINKS = [
  { href: '#notas', label: 'Notas' },
  { href: '#tarefas', label: 'Tarefas' },
  { href: '#calendario', label: 'Calendário' },
  { href: '#precos', label: 'Preços' },
] as const

export function Logo() {
  return (
    <span className="inline-flex items-center gap-2 text-[17px] font-semibold tracking-tight">
      <Image src="/icon.svg" alt="" width={24} height={24} unoptimized />
      Tenohub
    </span>
  )
}

export default function SiteHeader() {
  return (
    <header className="sticky top-0 z-20 bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-6">
        <Link href="/" aria-label="Tenohub, início" className="flex min-h-11 items-center">
          <Logo />
        </Link>
        <nav aria-label="Seções" className="hidden gap-8 text-sm text-muted-foreground md:flex">
          {LINKS.map((link) => (
            <a key={link.href} href={link.href} className="py-3 transition-colors hover:text-foreground">
              {link.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-1 sm:gap-2">
          <Link
            href="/login"
            className="inline-flex min-h-11 items-center px-3 text-sm font-medium transition-colors hover:text-primary"
          >
            Entrar
          </Link>
          <SignupButton className="min-h-9 px-4 text-sm">Criar conta</SignupButton>
        </div>
      </div>
    </header>
  )
}
