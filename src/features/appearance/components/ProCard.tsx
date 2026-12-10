'use client'

import { Check } from 'lucide-react'

import type { PlanInfo } from '@/lib/plan'

const PERKS = ['6 temas de cor com gradiente', 'Cor de destaque personalizada', 'Novos recursos Pro primeiro']

/** Cartão do plano Pro (configurações). Pagamento ainda não integrado. */
export default function ProCard({ plan }: { plan: PlanInfo }) {
  const isPro = plan.tier === 'pro'
  return (
    <div
      id="pro"
      className="relative overflow-hidden rounded-xl bg-[linear-gradient(160deg,var(--primary),#9a3f18)] p-5 text-white shadow-md"
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_60%_at_100%_0%,rgba(255,255,255,.22),transparent_60%)]" />
      <div className="relative flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3 className="font-serif text-2xl leading-tight">
            Tenohub <em>Pro</em>
          </h3>
          <p className="mt-1 text-sm text-white/85">
            {isPro
              ? plan.trialDaysLeft !== null
                ? `Você está no teste do Pro · ${plan.trialDaysLeft} ${plan.trialDaysLeft === 1 ? 'dia restante' : 'dias restantes'}`
                : 'Você é Pro. Obrigado por apoiar o Tenohub!'
              : 'Deixe o Tenohub com a sua cara.'}
          </p>
          <ul className="mt-3 flex flex-col gap-1 text-sm">
            {PERKS.map((p) => (
              <li key={p} className="flex items-center gap-2">
                <Check size={14} className="shrink-0" />
                {p}
              </li>
            ))}
          </ul>
        </div>
        {!isPro && (
          <div className="flex flex-col items-end gap-1">
            <span className="text-sm">
              <strong className="text-xl">R$ 19</strong>/mês
            </span>
            <button
              type="button"
              disabled
              title="O pagamento ainda não está disponível"
              className="rounded-md bg-white/95 px-3 py-1.5 text-sm font-semibold text-[#6b2f0f] disabled:opacity-80"
            >
              Assinar · em breve
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
