import { Check } from 'lucide-react'

import { THEMES } from '@/features/appearance/catalog'
import { PRO_PERKS, PRO_PRICES, formatBRL, monthlyEquivalentCents, yearlyFreeMonths } from '@/features/pro/catalog'
import { FREE_AUTOMATION_LIMIT } from '@/features/tasks/automations'
import { cn } from '@/lib/utils'
import { QuietButton, SignupButton } from './links'

const FREE_PERKS = [
  'Notas, pastas, tags e tarefas ilimitadas',
  'Uso offline e sincronização entre aparelhos',
  'Lista, quadro, cronograma e calendário',
  `${THEMES.filter((t) => t.tier === 'free').length} temas`,
  `Até ${FREE_AUTOMATION_LIMIT} automações ativas`,
]

/**
 * Planos. Preços e vantagens vêm do catálogo do Pro (o mesmo do checkout). Mensal/anual é
 * um par de rádios e a troca é só CSS (:has), sem JavaScript.
 */
export default function Pricing() {
  return (
    <div className="group">
      <fieldset className="mx-auto flex w-fit rounded-full bg-muted p-1">
        <legend className="sr-only">Período de cobrança do Pro</legend>
        <Cycle id="ciclo-mensal">Mensal</Cycle>
        <Cycle id="ciclo-anual" defaultChecked>
          Anual, {yearlyFreeMonths()} meses grátis
        </Cycle>
      </fieldset>

      <div className="mx-auto mt-10 grid max-w-4xl gap-4 md:grid-cols-2">
        <section aria-labelledby="plano-gratis" className="flex flex-col rounded-3xl border border-transparent bg-muted p-7 sm:p-9">
          <h3 id="plano-gratis" className="text-xl font-semibold tracking-tight">
            Grátis
          </h3>
          <p className="mt-4 text-5xl font-semibold tracking-[-0.04em]">{formatBRL(0)}</p>
          <p className="mt-2 min-h-5 text-sm text-muted-foreground">Não pede cartão.</p>
          <Perks items={FREE_PERKS} className="mt-8" />
          <QuietButton href="/signup" className="mt-9 w-full bg-white hover:bg-white/60">
            Começar grátis
          </QuietButton>
        </section>

        <section aria-labelledby="plano-pro" className="flex flex-col rounded-3xl border border-border p-7 sm:p-9">
          <h3 id="plano-pro" className="text-xl font-semibold tracking-tight">
            Pro
          </h3>
          <div className="hidden group-has-[#ciclo-mensal:checked]:block">
            <Price cents={PRO_PRICES.monthly.totalCents} note="Cobrado todo mês." />
          </div>
          <div className="hidden group-has-[#ciclo-anual:checked]:block">
            <Price cents={monthlyEquivalentCents('yearly')} note={`${formatBRL(PRO_PRICES.yearly.totalCents)} por ano.`} />
          </div>
          <Perks items={['Tudo do plano grátis', ...PRO_PERKS]} className="mt-8" />
          <SignupButton className="mt-9 w-full">Criar conta e assinar</SignupButton>
        </section>
      </div>

      <p className="mx-auto mt-6 max-w-xl text-center text-sm leading-relaxed text-muted-foreground">
        A assinatura é feita dentro do app. No cartão ela renova sozinha e você cancela quando quiser. No Pix você paga 1
        ou 12 meses, sem renovação.
      </p>
    </div>
  )
}

function Cycle({ id, defaultChecked, children }: { id: string; defaultChecked?: boolean; children: React.ReactNode }) {
  return (
    <label className="cursor-pointer">
      <input type="radio" id={id} name="ciclo" defaultChecked={defaultChecked} className="peer sr-only" />
      <span className="flex min-h-10 items-center rounded-full px-5 text-sm font-medium text-muted-foreground transition-colors peer-checked:bg-background peer-checked:text-foreground peer-checked:shadow-sm peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring hover:text-foreground">
        {children}
      </span>
    </label>
  )
}

function Price({ cents, note }: { cents: number; note: string }) {
  return (
    <>
      <p className="mt-4 text-5xl font-semibold tracking-[-0.04em]">
        {formatBRL(cents)}
        <span className="text-lg font-normal tracking-normal text-muted-foreground"> /mês</span>
      </p>
      <p className="mt-2 min-h-5 text-sm text-muted-foreground">{note}</p>
    </>
  )
}

function Perks({ items, className }: { items: readonly string[]; className?: string }) {
  return (
    <ul className={cn('flex flex-1 flex-col gap-3 text-[15px]', className)}>
      {items.map((item) => (
        <li key={item} className="flex gap-3">
          <Check size={17} aria-hidden className="mt-[3px] shrink-0 text-primary" />
          {item}
        </li>
      ))}
    </ul>
  )
}
