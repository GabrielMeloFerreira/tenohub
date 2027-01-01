import Link from 'next/link'

import { cn } from '@/lib/utils'

const base =
  'inline-flex min-h-11 items-center justify-center rounded-full px-6 text-[15px] font-medium transition-colors duration-200'

/** Botão principal do site: sempre leva a criar a conta. */
export function SignupButton({ children = 'Criar conta grátis', className }: { children?: React.ReactNode; className?: string }) {
  return (
    <Link href="/signup" className={cn(base, 'bg-primary text-primary-foreground hover:bg-[#9c4818]', className)}>
      {children}
    </Link>
  )
}

export function QuietButton({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) {
  return (
    <Link href={href} className={cn(base, 'bg-muted text-foreground hover:bg-[#eceae6]', className)}>
      {children}
    </Link>
  )
}
