'use client'

import { useState, useTransition } from 'react'
import { Check, CreditCard, Lock, Minus, QrCode, ShieldCheck, Sparkles } from 'lucide-react'

import ProBadge from '@/features/appearance/components/ProBadge'
import type { PlanInfo } from '@/lib/plan'
import { cn } from '@/lib/utils'
import {
  BILLING_CYCLES,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
  PLAN_COMPARISON,
  PRO_PERKS,
  PRO_PRICES,
  formatBRL,
  monthlyEquivalentCents,
  yearlyFreeMonths,
  yearlySavingsCents,
  type BillingCycle,
  type PaymentMethod,
} from '../catalog'
import { startCheckout } from '../server/actions'

interface ProViewProps {
  plan: PlanInfo
  /** Leva às configurações, onde dá para ver os temas Pro em prévia. */
  onTryThemes: () => void
}

/**
 * Tela do Tenohub Pro: escolha do plano, forma de pagamento e resumo.
 * O pagamento em si ainda não existe — ver `startCheckout`.
 */
export default function ProView({ plan, onTryThemes }: ProViewProps) {
  const paying = plan.tier === 'pro' && plan.trialDaysLeft === null
  const trialing = plan.tier === 'pro' && plan.trialDaysLeft !== null

  return (
    <div className="@container min-w-0 flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-5xl px-4 py-6 md:px-8 md:py-8">
        <Hero />

        {paying ? (
          <StatusCard title="Você é Pro" text="Obrigado por apoiar o Tenohub! Todos os recursos Pro estão liberados." />
        ) : (
          <>
            {trialing && (
              <StatusCard
                title={`Você está no teste do Pro · ${plan.trialDaysLeft} ${plan.trialDaysLeft === 1 ? 'dia restante' : 'dias restantes'}`}
                text="Assine para continuar com os recursos Pro quando o teste acabar."
              />
            )}
            <Checkout />
          </>
        )}

        <Comparison />

        {plan.tier !== 'pro' && (
          <p className="mt-4 text-sm text-muted-foreground">
            Quer ver antes de assinar?{' '}
            <button type="button" onClick={onTryThemes} className="font-medium text-primary underline-offset-2 hover:underline">
              Experimente os temas Pro em prévia
            </button>{' '}
            nas Configurações.
          </p>
        )}
      </div>
    </div>
  )
}

function Hero() {
  return (
    <header className="relative overflow-hidden rounded-2xl bg-[linear-gradient(160deg,var(--primary),#9a3f18)] px-6 py-8 text-white shadow-md md:px-10 md:py-10">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_70%_at_100%_0%,rgba(255,255,255,.24),transparent_60%)]" />
      <div className="relative">
        <p className="flex items-center gap-2 text-xs font-semibold tracking-wider text-white/80 uppercase">
          <Sparkles size={14} /> Tenohub Pro
        </p>
        <h2 className="mt-2 font-serif text-3xl leading-tight md:text-4xl">
          Deixe o Tenohub com a <em>sua</em> cara.
        </h2>
        <p className="mt-2 max-w-xl text-sm text-white/85 md:text-base">
          Temas com gradiente, cor de destaque do seu jeito e automações sem limite. Notas e tarefas continuam
          ilimitadas em qualquer plano.
        </p>
        <ul className="mt-5 grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
          {PRO_PERKS.map((perk) => (
            <li key={perk} className="flex items-center gap-2">
              <Check size={14} className="shrink-0" />
              {perk}
            </li>
          ))}
        </ul>
      </div>
    </header>
  )
}

function StatusCard({ title, text }: { title: string; text: string }) {
  return (
    <div role="status" className="mt-6 flex items-start gap-3 rounded-xl border border-primary/40 bg-primary/5 p-4">
      <ProBadge className="mt-0.5" />
      <div className="text-sm">
        <p className="font-medium text-foreground">{title}</p>
        <p className="mt-0.5 text-muted-foreground">{text}</p>
      </div>
    </div>
  )
}

/** Cartão de opção com um radio nativo escondido (teclado e leitor de tela funcionam). */
function OptionCard({
  name,
  value,
  checked,
  onSelect,
  children,
}: {
  name: string
  value: string
  checked: boolean
  onSelect: () => void
  children: React.ReactNode
}) {
  return (
    <label
      className={cn(
        'relative flex cursor-pointer flex-col gap-1 rounded-xl border p-4 transition-colors',
        'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring',
        checked ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'border-border hover:bg-muted/50'
      )}
    >
      <input type="radio" name={name} value={value} checked={checked} onChange={onSelect} className="sr-only" />
      {checked && (
        <span className="absolute top-3 right-3 flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <Check size={12} strokeWidth={3} />
        </span>
      )}
      {children}
    </label>
  )
}

function StepTitle({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <legend className="mb-3 flex items-center gap-2 text-sm font-semibold text-foreground">
      <span className="flex size-5 items-center justify-center rounded-full bg-muted text-xs">{n}</span>
      {children}
    </legend>
  )
}

const METHOD_INFO: Record<PaymentMethod, { icon: typeof CreditCard; hint: string; form: string }> = {
  card: {
    icon: CreditCard,
    hint: 'Renova automaticamente',
    form: 'Aqui vai aparecer o formulário seguro do provedor de pagamento para você informar o cartão.',
  },
  pix: {
    icon: QrCode,
    hint: 'Pague pelo app do banco',
    form: 'Aqui vai aparecer o QR Code do Pix, com o código copia e cola.',
  },
}

function Checkout() {
  const [cycle, setCycle] = useState<BillingCycle>('yearly')
  const [method, setMethod] = useState<PaymentMethod>('card')
  const [notice, setNotice] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const price = PRO_PRICES[cycle]
  const freeMonths = yearlyFreeMonths()

  function choose<T>(set: (v: T) => void, value: T) {
    set(value)
    setNotice(null)
  }

  function handleSubscribe() {
    setNotice(null)
    startTransition(async () => {
      try {
        const result = await startCheckout({ cycle, method })
        if (!result.ok) setNotice(result.message)
      } catch {
        setNotice('Não foi possível falar com o servidor. Verifique a conexão e tente de novo.')
      }
    })
  }

  return (
    <div className="mt-8 grid gap-8 @3xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="flex min-w-0 flex-col gap-8">
        <fieldset>
          <StepTitle n={1}>Escolha o plano</StepTitle>
          <div className="grid gap-3 sm:grid-cols-2">
            {BILLING_CYCLES.map((c) => {
              const p = PRO_PRICES[c]
              return (
                <OptionCard key={c} name="cycle" value={c} checked={cycle === c} onSelect={() => choose(setCycle, c)}>
                  <span className="flex items-center gap-2 text-sm font-medium text-foreground">
                    {p.label}
                    {c === 'yearly' && freeMonths > 0 && (
                      <span className="rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold text-primary-foreground">
                        {freeMonths === 1 ? '1 mês grátis' : `${freeMonths} meses grátis`}
                      </span>
                    )}
                  </span>
                  <span className="text-2xl font-semibold text-foreground">
                    {formatBRL(p.totalCents)}
                    <span className="text-sm font-normal text-muted-foreground">/{c === 'monthly' ? 'mês' : 'ano'}</span>
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {c === 'yearly' ? `Equivale a ${formatBRL(monthlyEquivalentCents(c))}/mês` : 'Cobrado todo mês'}
                  </span>
                </OptionCard>
              )
            })}
          </div>
        </fieldset>

        <fieldset>
          <StepTitle n={2}>Forma de pagamento</StepTitle>
          <div className="grid gap-3 sm:grid-cols-2">
            {PAYMENT_METHODS.map((m) => {
              const { icon: Icon, hint } = METHOD_INFO[m]
              return (
                <OptionCard key={m} name="method" value={m} checked={method === m} onSelect={() => choose(setMethod, m)}>
                  <span className="flex items-center gap-2 text-sm font-medium text-foreground">
                    <Icon size={18} className="text-muted-foreground" />
                    {PAYMENT_METHOD_LABELS[m]}
                  </span>
                  <span className="text-xs text-muted-foreground">{hint}</span>
                </OptionCard>
              )
            })}
          </div>
        </fieldset>

        <fieldset>
          <StepTitle n={3}>
            Pagamento
            <span className="rounded-full border border-border px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
              em breve
            </span>
          </StepTitle>
          <div className="flex items-start gap-3 rounded-xl border border-dashed border-border bg-muted/30 px-4 py-5 text-sm text-muted-foreground">
            <Lock size={16} className="mt-0.5 shrink-0" />
            <p>{METHOD_INFO[method].form}</p>
          </div>
        </fieldset>
      </div>

      <aside className="h-fit rounded-xl border border-border bg-card p-5 text-card-foreground shadow-sm @3xl:sticky @3xl:top-0">
        <h3 className="text-sm font-semibold">Resumo</h3>
        <dl className="mt-4 flex flex-col gap-2 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-muted-foreground">Plano</dt>
            <dd className="text-right">Tenohub Pro · {price.label}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-muted-foreground">Pagamento</dt>
            <dd className="text-right">{PAYMENT_METHOD_LABELS[method]}</dd>
          </div>
          {cycle === 'yearly' && yearlySavingsCents() > 0 && (
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Economia</dt>
              <dd className="text-right text-green-600 dark:text-green-400">
                {formatBRL(yearlySavingsCents())} no ano
              </dd>
            </div>
          )}
        </dl>
        <div className="mt-4 flex items-baseline justify-between border-t border-border pt-4">
          <span className="text-sm font-medium">Total</span>
          <span className="text-2xl font-semibold">{formatBRL(price.totalCents)}</span>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          {cycle === 'yearly' ? 'Cobrado uma vez por ano.' : 'Cobrado todo mês.'} Cancele quando quiser.
        </p>

        <button
          type="button"
          onClick={handleSubscribe}
          disabled={pending}
          className="mt-5 w-full rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm hover:opacity-90 disabled:opacity-60"
        >
          {pending ? 'Aguarde…' : `Assinar por ${formatBRL(price.totalCents)}`}
        </button>

        {notice && (
          <p role="status" className="mt-3 rounded-md border border-border bg-muted px-3 py-2 text-xs text-foreground">
            {notice}
          </p>
        )}

        <p className="mt-4 flex items-start gap-1.5 text-[11px] leading-snug text-muted-foreground">
          <ShieldCheck size={13} className="mt-px shrink-0" />
          O pagamento ainda está sendo integrado: por enquanto nenhuma cobrança é feita.
        </p>
      </aside>
    </div>
  )
}

function Cell({ value }: { value: boolean | string }) {
  if (value === true)
    return (
      <>
        <Check size={16} className="mx-auto text-primary" aria-hidden="true" />
        <span className="sr-only">Incluído</span>
      </>
    )
  if (value === false)
    return (
      <>
        <Minus size={16} className="mx-auto text-muted-foreground/50" aria-hidden="true" />
        <span className="sr-only">Não incluído</span>
      </>
    )
  return <span className="text-xs font-medium text-foreground">{value}</span>
}

function Comparison() {
  return (
    <section className="mt-10">
      <h3 className="text-base font-semibold text-foreground">Grátis × Pro</h3>
      <div className="mt-3 overflow-hidden rounded-xl border border-border">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-xs text-muted-foreground">
            <tr>
              <th scope="col" className="px-4 py-2.5 text-left font-medium">
                Recurso
              </th>
              <th scope="col" className="w-20 px-2 py-2.5 text-center font-medium sm:w-28">
                Grátis
              </th>
              <th scope="col" className="w-20 px-2 py-2.5 text-center font-medium sm:w-28">
                <ProBadge />
              </th>
            </tr>
          </thead>
          <tbody>
            {PLAN_COMPARISON.map((row) => (
              <tr key={row.feature} className="border-t border-border">
                <th scope="row" className="px-4 py-2.5 text-left font-normal text-foreground">
                  {row.feature}
                </th>
                <td className="px-2 py-2.5 text-center">
                  <Cell value={row.free} />
                </td>
                <td className="px-2 py-2.5 text-center">
                  <Cell value={row.pro} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
