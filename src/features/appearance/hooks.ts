'use client'

import { useCallback, useEffect, useSyncExternalStore } from 'react'
import { useQueryClient } from '@tanstack/react-query'

import { toast } from '@/lib/toast'
import { proFeaturesUsed, type Appearance } from './catalog'
import {
  appearanceStore,
  endPreview,
  initAppearance,
  previewAppearance,
  reapplyAppearance,
  saveAppearance,
} from './store'

export function useAppearanceState() {
  return useSyncExternalStore(
    appearanceStore.subscribe,
    appearanceStore.getState,
    appearanceStore.getServerState
  )
}

/**
 * Aparência + ações. No plano grátis, escolher algo Pro abre uma prévia (como os temas
 * do Discord Nitro) em vez de salvar.
 */
export function useAppearance(isPro: boolean) {
  const qc = useQueryClient()
  const { saved, preview } = useAppearanceState()

  const update = useCallback(
    (patch: Partial<Appearance>) => {
      const next = { ...saved, ...patch }
      if (!isPro && proFeaturesUsed(next).length > 0) {
        previewAppearance(patch)
        return
      }
      saveAppearance(qc, patch)
    },
    [qc, saved, isPro]
  )

  return { appearance: preview ?? saved, saved, preview, update, endPreview }
}

/** Liga a aparência da conta na abertura e acompanha o tema do sistema. */
export function useAppearanceSync(fromServer: Appearance | null, isPro: boolean) {
  const qc = useQueryClient()

  useEffect(() => {
    initAppearance(qc, fromServer, isPro)
    // Só na abertura: depois disso o estado local é a fonte (e vai para a conta).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    media.addEventListener('change', reapplyAppearance)
    return () => media.removeEventListener('change', reapplyAppearance)
  }, [])
}

export function useNotifyProRequired() {
  return useCallback((what: string) => {
    toast(`${what} é um recurso do Tenohub Pro`, { description: 'Você pode experimentar em prévia.' })
  }, [])
}
