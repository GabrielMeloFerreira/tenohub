'use client'

import { Check, Lock, Monitor } from 'lucide-react'

import { cn } from '@/lib/utils'
import {
  ACCENTS,
  EDITOR_FONTS,
  FONT_SCALE,
  THEMES,
  type Appearance,
  type ThemeChoice,
} from '../catalog'
import { useAppearance } from '../hooks'
import ProBadge from './ProBadge'

/** Seção "Aparência" das configurações, no estilo dos temas do Discord. */
export default function AppearanceSettings({ isPro }: { isPro: boolean }) {
  const { appearance, saved, update } = useAppearance(isPro)
  const baseThemes = THEMES.filter((t) => t.tier === 'free')
  const proThemes = THEMES.filter((t) => t.tier === 'pro')

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h4 className="mb-2 text-xs font-medium text-muted-foreground">Tema</h4>
        <div role="radiogroup" aria-label="Tema" className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {baseThemes.map((t) => (
            <ThemeTile
              key={t.id}
              label={t.name}
              selected={appearance.theme === t.id}
              onSelect={() => update({ theme: t.id })}
              preview={
                <span className="flex h-full w-full overflow-hidden rounded-md" style={{ background: t.swatch[0] }}>
                  <span className="h-full w-1/3" style={{ background: t.swatch[0], filter: 'brightness(0.92)' }} />
                  <span className="m-1.5 flex flex-1 flex-col gap-1 rounded p-1" style={{ background: t.swatch[1] }}>
                    <span className="h-1.5 w-3/4 rounded-full" style={{ background: t.swatch[2] }} />
                    <span className="h-1 w-1/2 rounded-full opacity-40" style={{ background: t.mode === 'dark' ? '#fff' : '#000' }} />
                  </span>
                </span>
              }
            />
          ))}
          <ThemeTile
            label="Sistema"
            selected={appearance.theme === 'system'}
            onSelect={() => update({ theme: 'system' })}
            preview={
              <span className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-md bg-[linear-gradient(135deg,#f8f5ee_50%,#1a1612_50%)]">
                <Monitor size={18} className="text-[#b4561f] drop-shadow" />
              </span>
            }
          />
        </div>
      </div>

      <div>
        <h4 className="mb-2 flex items-center gap-2 text-xs font-medium text-muted-foreground">
          Temas de cor <ProBadge />
          {!isPro && <span className="font-normal">Clique para ver uma prévia</span>}
        </h4>
        <div role="radiogroup" aria-label="Temas de cor" className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {proThemes.map((t) => (
            <ThemeTile
              key={t.id}
              label={t.name}
              locked={!isPro}
              selected={appearance.theme === t.id}
              onSelect={() => update({ theme: t.id as ThemeChoice })}
              preview={<span className="block h-full w-full rounded-md" style={{ background: t.gradient }} />}
            />
          ))}
        </div>
      </div>

      <div>
        <h4 className="mb-2 text-xs font-medium text-muted-foreground">Cor de destaque</h4>
        <div role="radiogroup" aria-label="Cor de destaque" className="flex flex-wrap items-center gap-2">
          {ACCENTS.filter((a) => a.id !== 'custom').map((a) => (
            <button
              key={a.id}
              type="button"
              role="radio"
              aria-checked={appearance.accent === a.id}
              aria-label={a.name}
              title={a.name}
              onClick={() => update({ accent: a.id })}
              className={cn(
                'inline-flex size-8 items-center justify-center rounded-full border-2 transition-transform hover:scale-105',
                appearance.accent === a.id ? 'border-foreground' : 'border-transparent'
              )}
            >
              {a.hex ? (
                <span className="size-6 rounded-full" style={{ background: a.hex }} />
              ) : (
                <span className="size-6 rounded-full bg-[conic-gradient(from_180deg,#c2632b,#4c79c9,#3a9a63,#855dbf,#d14c36,#c2632b)] opacity-70" />
              )}
            </button>
          ))}
          <label
            title="Cor personalizada (Pro)"
            className={cn(
              'relative inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border-2 pr-2.5 pl-1 text-xs text-muted-foreground',
              appearance.accent === 'custom' ? 'border-foreground' : 'border-border'
            )}
          >
            <span className="size-6 rounded-full border border-border" style={{ background: appearance.customAccent }} />
            Personalizada
            {!isPro && <Lock size={11} />}
            <input
              type="color"
              aria-label="Cor personalizada"
              value={appearance.customAccent}
              onChange={(e) => update({ accent: 'custom', customAccent: e.target.value })}
              className="absolute inset-0 cursor-pointer opacity-0"
            />
          </label>
        </div>
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <label className="flex flex-col gap-2">
          <span className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            Tamanho do texto
            <span className="tabular-nums">{Math.round(saved.fontScale * 100)}%</span>
          </span>
          <input
            type="range"
            min={FONT_SCALE.min}
            max={FONT_SCALE.max}
            step={FONT_SCALE.step}
            value={saved.fontScale}
            onChange={(e) => update({ fontScale: Number(e.target.value) })}
            className="accent-primary"
          />
        </label>

        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium text-muted-foreground">Fonte das notas</span>
          <div role="radiogroup" aria-label="Fonte das notas" className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1">
            {EDITOR_FONTS.map((f) => (
              <button
                key={f.id}
                type="button"
                role="radio"
                aria-checked={saved.editorFont === f.id}
                onClick={() => update({ editorFont: f.id as Appearance['editorFont'] })}
                className={cn(
                  'rounded-md px-2 py-1.5 text-xs transition-colors',
                  saved.editorFont === f.id ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
                )}
                style={{ fontFamily: f.css }}
              >
                <span className="block text-base leading-none">Aa</span>
                {f.name}
              </button>
            ))}
          </div>
        </div>
      </div>
      <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-border px-4 py-3">
        <span>
          <span className="block text-sm text-foreground">Comemorar ao concluir tarefas</span>
          <span className="block text-xs text-muted-foreground">Um confete rápido quando uma tarefa vai para “concluída”.</span>
        </span>
        <input
          type="checkbox"
          checked={saved.celebrate}
          onChange={(e) => update({ celebrate: e.target.checked })}
          className="size-4 shrink-0 accent-primary"
        />
      </label>
    </div>
  )
}

function ThemeTile({
  label,
  selected,
  locked,
  preview,
  onSelect,
}: {
  label: string
  selected: boolean
  locked?: boolean
  preview: React.ReactNode
  onSelect: () => void
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-label={locked ? `${label} (Pro — prévia)` : label}
      onClick={onSelect}
      className="group flex flex-col items-center gap-1.5 text-xs text-muted-foreground"
    >
      <span
        className={cn(
          'relative block h-14 w-full rounded-lg border-2 p-0.5 transition-colors',
          selected ? 'border-primary' : 'border-border group-hover:border-muted-foreground/50'
        )}
      >
        {preview}
        {selected && (
          <span className="absolute -top-1.5 -right-1.5 inline-flex size-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <Check size={10} strokeWidth={3} />
          </span>
        )}
        {locked && !selected && (
          <span className="absolute right-1 bottom-1 inline-flex size-4 items-center justify-center rounded-full bg-black/45 text-white">
            <Lock size={9} />
          </span>
        )}
      </span>
      <span className={cn(selected && 'font-medium text-foreground')}>{label}</span>
    </button>
  )
}
