'use client'

import { createContext, useCallback, useContext } from 'react'

import { toast } from '@/lib/toast'
import type { PlanInfo } from '@/lib/plan'

type PlanContextValue = {
  plan: PlanInfo
  isPro: boolean
  /** Abre a tela do Pro. */
  openPro: () => void
}

const FREE_CONTEXT: PlanContextValue = {
  plan: { tier: 'free', trialDaysLeft: null, courtesy: null },
  isPro: false,
  openPro: () => undefined,
}

const PlanContext = createContext<PlanContextValue>(FREE_CONTEXT)

export const PlanProvider = PlanContext.Provider

/** Plano do usuário logado, em qualquer componente dentro do AppShell. */
export function usePlan() {
  return useContext(PlanContext)
}

/**
 * Para recursos Pro: `requirePro('Histórico de versões')` devolve true se pode usar;
 * senão mostra um aviso com "Ver o Pro" e devolve false.
 */
export function useRequirePro() {
  const { isPro, openPro } = usePlan()
  return useCallback(
    (feature: string) => {
      if (isPro) return true
      toast(`${feature} é um recurso Pro`, {
        description: 'Assine para liberar este e todos os recursos Pro.',
        action: { label: 'Ver o Pro', onClick: openPro },
      })
      return false
    },
    [isPro, openPro]
  )
}
