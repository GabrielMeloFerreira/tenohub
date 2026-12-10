'use client'

import { Sparkles } from 'lucide-react'

import { proFeaturesUsed } from '../catalog'
import { useAppearanceState } from '../hooks'
import { endPreview } from '../store'

/** Faixa no topo durante a prévia de um recurso Pro (como os temas do Discord Nitro). */
export default function PreviewBanner({ onSeePro }: { onSeePro: () => void }) {
  const { preview } = useAppearanceState()
  if (!preview) return null
  const features = proFeaturesUsed(preview)

  return (
    <div
      role="status"
      className="fixed inset-x-0 top-0 z-[60] flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-[linear-gradient(90deg,var(--primary),#9a3f18)] px-4 py-2 text-sm text-white shadow-lg"
    >
      <Sparkles size={15} className="shrink-0" />
      <span>
        Prévia: <strong>{features.join(' e ') || 'aparência'}</strong> — disponível no Tenohub Pro.
      </span>
      <span className="flex gap-2">
        <button
          type="button"
          onClick={onSeePro}
          className="rounded-md bg-white/95 px-2.5 py-1 text-xs font-semibold text-[#6b2f0f] hover:bg-white"
        >
          Conhecer o Pro
        </button>
        <button
          type="button"
          onClick={endPreview}
          className="rounded-md border border-white/50 px-2.5 py-1 text-xs font-medium hover:bg-white/10"
        >
          Sair da prévia
        </button>
      </span>
    </div>
  )
}
