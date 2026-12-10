'use client'

import { useSyncExternalStore } from 'react'
import { CheckCircle2, Download, Share, SquarePlus } from 'lucide-react'

import { toast } from '@/lib/toast'
import { installStore, promptInstall } from './install'

export function useInstallState() {
  return useSyncExternalStore(installStore.subscribe, installStore.get, installStore.getServer)
}

/** Configurações › Aplicativo: instalar o Tenohub como app (PWA). */
export default function InstallCard() {
  const state = useInstallState()

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-border p-5 sm:flex-row sm:items-center">
      {/* eslint-disable-next-line @next/next/no-img-element -- ícone local pequeno */}
      <img src="/icons/icon-192.png" alt="" className="size-14 shrink-0 rounded-2xl shadow-sm" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-foreground">Tenohub no celular e no computador</p>
        {state === 'installed' && (
          <p className="mt-1 flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 size={13} /> Você está usando o app instalado.
          </p>
        )}
        {state === 'available' && (
          <p className="mt-1 text-xs text-muted-foreground">
            Instale para abrir como um app, com ícone próprio, em tela cheia e funcionando offline.
          </p>
        )}
        {state === 'ios' && (
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            No Safari, toque em <Share size={12} className="inline align-[-2px]" /> <strong>Compartilhar</strong> e depois em{' '}
            <SquarePlus size={12} className="inline align-[-2px]" /> <strong>Adicionar à Tela de Início</strong>.
          </p>
        )}
        {state === 'unsupported' && (
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            No Chrome ou Edge, use o ícone de instalar na barra de endereço (ou o menu › Instalar Tenohub). No
            celular: menu do navegador › Adicionar à tela inicial.
          </p>
        )}
      </div>
      {state === 'available' && (
        <button
          type="button"
          onClick={async () => {
            if (await promptInstall()) toast('Tenohub instalado!', { description: 'Procure o ícone na tela inicial.' })
          }}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          <Download size={15} />
          Instalar app
        </button>
      )}
    </div>
  )
}
