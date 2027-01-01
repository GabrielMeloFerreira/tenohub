'use client'

import { useEffect, useRef, useSyncExternalStore } from 'react'
import { Check, Headphones, Lock } from 'lucide-react'

import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Slider } from '@/components/ui/slider'
import ProBadge from '@/features/appearance/components/ProBadge'
import { usePlan, useRequirePro } from '@/features/pro/plan-context'
import { cn } from '@/lib/utils'
import { FOCUS_SOUNDS, playFocusSound, type FocusSoundId } from './sounds'

/*
 * Som de fundo do foco (Pro; o ruído marrom é grátis). A escolha fica no aparelho e toca
 * enquanto a sessão de foco está rodando.
 */

const KEY = 'tenohub:focus-sound'
type SoundPrefs = { id: FocusSoundId | null; volume: number }
const DEFAULT: SoundPrefs = { id: null, volume: 0.5 }

let prefs: SoundPrefs = DEFAULT
let loaded = false
const listeners = new Set<() => void>()

function read(): SoundPrefs {
  if (!loaded && typeof window !== 'undefined') {
    loaded = true
    try {
      prefs = { ...DEFAULT, ...(JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? {}) }
    } catch {
      prefs = DEFAULT
    }
  }
  return prefs
}

function write(next: Partial<SoundPrefs>) {
  prefs = { ...read(), ...next }
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs))
  } catch {
    // modo privado: vale só nesta aba
  }
  listeners.forEach((l) => l())
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

let ctx: AudioContext | null = null
function audio() {
  if (!ctx) ctx = new AudioContext()
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

export function useSoundPrefs() {
  return useSyncExternalStore(subscribe, read, () => DEFAULT)
}

/** Toca o som escolhido enquanto `active` (sessão rodando, não pausada). */
export function useFocusSoundPlayer(active: boolean) {
  const { id, volume } = useSoundPrefs()
  const { isPro } = usePlan()
  const player = useRef<ReturnType<typeof playFocusSound> | null>(null)
  const allowed = id !== null && (isPro || FOCUS_SOUNDS.find((s) => s.id === id)?.tier === 'free')

  useEffect(() => {
    if (!active || !allowed || !id) return
    const context = audio()
    player.current = playFocusSound(context, id, read().volume)
    // Depois de recarregar a página, o navegador só deixa tocar após um clique.
    const unlock = () => void context.resume()
    window.addEventListener('pointerdown', unlock, { once: true })
    return () => {
      window.removeEventListener('pointerdown', unlock)
      player.current?.stop()
      player.current = null
    }
  }, [active, allowed, id])

  useEffect(() => {
    player.current?.setVolume(volume)
  }, [volume])
}

export function FocusSoundButton() {
  const { id, volume } = useSoundPrefs()
  const { isPro } = usePlan()
  const requirePro = useRequirePro()

  return (
    <Popover>
      <PopoverTrigger
        aria-label="Som de fundo"
        title="Som de fundo"
        className={cn(
          'rounded-md p-1.5 hover:bg-muted hover:text-foreground',
          id ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground'
        )}
      >
        <Headphones size={14} />
      </PopoverTrigger>
      <PopoverContent align="end" side="top" className="w-60 p-2">
        <p className="px-2 pt-1 pb-2 text-xs font-semibold text-foreground">Som de fundo</p>
        <button
          type="button"
          onClick={() => write({ id: null })}
          className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted"
        >
          <span className="w-5 text-center">🔇</span>
          <span className="flex-1 text-left">Sem som</span>
          {id === null && <Check size={14} className="text-primary" />}
        </button>
        {FOCUS_SOUNDS.map((s) => {
          const locked = s.tier === 'pro' && !isPro
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                if (locked && !requirePro('Sons de foco')) return
                audio() // o clique libera o áudio no navegador
                write({ id: s.id })
              }}
              className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted"
            >
              <span className="w-5 text-center">{s.emoji}</span>
              <span className="flex-1 text-left">{s.name}</span>
              {locked ? (
                <Lock size={12} className="text-muted-foreground" />
              ) : (
                id === s.id && <Check size={14} className="text-primary" />
              )}
            </button>
          )
        })}
        <div className="mt-2 border-t border-border px-2 pt-3 pb-1">
          <Slider aria-label="Volume" min={0} max={1} step={0.05} value={volume} onValueChange={(v) => write({ volume: v })} />
        </div>
        {!isPro && (
          <p className="flex items-center gap-1.5 px-2 pt-2 text-[11px] text-muted-foreground">
            <ProBadge /> libera chuva, mar, lareira e mais.
          </p>
        )}
      </PopoverContent>
    </Popover>
  )
}

/** Fica sempre montado no app (também no celular, com o menu fechado). */
export function FocusSoundPlayer({ active }: { active: boolean }) {
  useFocusSoundPlayer(active)
  return null
}
