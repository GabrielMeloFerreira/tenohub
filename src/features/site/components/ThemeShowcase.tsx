'use client'

import { useState } from 'react'
import Image, { type StaticImageData } from 'next/image'

import { cn } from '@/lib/utils'
import { FULL_WIDTH } from './Shot'

export type ThemeShot = {
  id: string
  name: string
  pro: boolean
  /** Cor ou gradiente da amostra (CSS). */
  swatch: string
  image: StaticImageData
}

/** O app em cada tema. Uma imagem só é baixada quando o tema é escolhido. */
export default function ThemeShowcase({ themes, initial }: { themes: ThemeShot[]; initial: string }) {
  const [active, setActive] = useState(initial)
  // As já vistas continuam montadas: a troca é um fade entre duas imagens carregadas.
  const [seen, setSeen] = useState([initial])

  function choose(id: string) {
    setActive(id)
    setSeen((ids) => (ids.includes(id) ? ids : [...ids, id]))
  }

  return (
    <div>
      <fieldset className="grid grid-cols-5 gap-x-2 gap-y-5 sm:flex sm:justify-between">
        <legend className="sr-only">Tema do app</legend>
        {themes.map((theme) => (
          <label key={theme.id} className="group flex cursor-pointer flex-col items-center gap-2 text-center">
            <input
              type="radio"
              name="tema"
              value={theme.id}
              checked={active === theme.id}
              onChange={() => choose(theme.id)}
              className="peer sr-only"
            />
            <span
              aria-hidden
              style={{ background: theme.swatch }}
              className="size-12 rounded-full border border-black/10 ring-offset-3 ring-offset-background transition-shadow group-hover:ring-2 group-hover:ring-border peer-checked:ring-2 peer-checked:ring-foreground peer-focus-visible:ring-3 peer-focus-visible:ring-ring sm:size-14"
            />
            <span className="text-xs leading-tight text-muted-foreground peer-checked:font-medium peer-checked:text-foreground sm:text-[13px]">
              {theme.name}
              {theme.pro && <span className="block text-[11px] font-medium text-primary sm:text-xs">Pro</span>}
            </span>
          </label>
        ))}
      </fieldset>

      <div className="relative mt-10 aspect-[7/8] overflow-hidden rounded-xl border border-black/10 bg-muted shadow-[0_24px_60px_-20px_rgb(60_45_25/0.28)] sm:aspect-[16/10]">
        {themes
          .filter((theme) => seen.includes(theme.id))
          .map((theme) => (
            <Image
              key={theme.id}
              src={theme.image}
              alt={active === theme.id ? `O Tenohub no tema ${theme.name}` : ''}
              aria-hidden={active !== theme.id}
              fill
              sizes={`(max-width: 639px) 200vw, ${FULL_WIDTH}`}
              placeholder="blur"
              className={cn(
                'animate-appear object-cover object-[99%_0] transition-opacity duration-300',
                active === theme.id ? 'opacity-100' : 'opacity-0'
              )}
            />
          ))}
      </div>
    </div>
  )
}
