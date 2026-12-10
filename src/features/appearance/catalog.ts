import { z } from 'zod'

/*
 * Catálogo de aparência. Compartilhado entre cliente (aplicar/escolher) e servidor
 * (validar e checar o plano). As cores dos temas ficam em app/globals.css, por
 * [data-theme="<id>"]; aqui ficam nome, modo (claro/escuro), plano e amostras.
 */

export type Tier = 'free' | 'pro'

export const THEMES = [
  { id: 'paper', name: 'Papel', mode: 'light', tier: 'free', swatch: ['#F8F5EE', '#FFFFFF', '#B4561F'] },
  { id: 'dark', name: 'Escuro', mode: 'dark', tier: 'free', swatch: ['#1A1612', '#221E18', '#E8A06A'] },
  { id: 'graphite', name: 'Grafite', mode: 'dark', tier: 'free', swatch: ['#1E1F22', '#2B2D31', '#E8A06A'] },
  { id: 'onyx', name: 'Onyx', mode: 'dark', tier: 'free', swatch: ['#000000', '#111111', '#E8A06A'] },
  { id: 'aurora', name: 'Aurora', mode: 'dark', tier: 'pro', gradient: 'linear-gradient(135deg, #0f3b45, #1d1f5a 55%, #4a1d5c)' },
  { id: 'sunset', name: 'Pôr do sol', mode: 'dark', tier: 'pro', gradient: 'linear-gradient(160deg, #3b1d3e, #6a2338 45%, #8a4a1d)' },
  { id: 'ocean', name: 'Oceano', mode: 'dark', tier: 'pro', gradient: 'linear-gradient(160deg, #0a1a33, #0d3150 50%, #0b4a4a)' },
  { id: 'forest', name: 'Floresta', mode: 'dark', tier: 'pro', gradient: 'linear-gradient(160deg, #0d1f16, #1c3322 50%, #33401a)' },
  { id: 'sakura', name: 'Sakura', mode: 'light', tier: 'pro', gradient: 'linear-gradient(160deg, #fde4ee, #f5e1f6 50%, #e6e3fb)' },
  { id: 'mint', name: 'Menta', mode: 'light', tier: 'pro', gradient: 'linear-gradient(160deg, #dcf5ea, #ddf0f8 50%, #eef3dc)' },
] as const

export type ThemeId = (typeof THEMES)[number]['id']
export type ThemeChoice = ThemeId | 'system'

/** Acentos do mock do Tenohub (grátis) + cor personalizada (Pro). */
export const ACCENTS = [
  { id: 'auto', name: 'Do tema', hex: null },
  { id: 'terracotta', name: 'Terracota', hex: '#C2632B' },
  { id: 'blue', name: 'Azul', hex: '#4C79C9' },
  { id: 'green', name: 'Verde', hex: '#3A9A63' },
  { id: 'violet', name: 'Violeta', hex: '#855DBF' },
  { id: 'red', name: 'Vermelho', hex: '#D14C36' },
  { id: 'custom', name: 'Personalizada', hex: null },
] as const

export type AccentId = (typeof ACCENTS)[number]['id']

/** `css` resolve dentro do <body> (onde o next/font define as variáveis das fontes). */
export const EDITOR_FONTS = [
  { id: 'sans', name: 'Sem serifa', css: 'var(--font-geist-sans), sans-serif' },
  { id: 'serif', name: 'Serifada', css: 'var(--font-fraunces), serif' },
  { id: 'mono', name: 'Monoespaçada', css: 'var(--font-geist-mono), monospace' },
] as const

export const FONT_SCALE = { min: 0.85, max: 1.2, step: 0.05 } as const

const themeIds = THEMES.map((t) => t.id) as [ThemeId, ...ThemeId[]]
const accentIds = ACCENTS.map((a) => a.id) as [AccentId, ...AccentId[]]

export const appearanceSchema = z.object({
  theme: z.enum([...themeIds, 'system']).default('dark'),
  accent: z.enum(accentIds).default('auto'),
  customAccent: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Cor inválida.')
    .default('#C2632B'),
  fontScale: z.number().min(FONT_SCALE.min).max(FONT_SCALE.max).default(1),
  editorFont: z.enum(['sans', 'serif', 'mono']).default('sans'),
  /** Comemoração (confete) ao concluir uma tarefa. */
  celebrate: z.boolean().default(true),
})

export type Appearance = z.output<typeof appearanceSchema>

export const DEFAULT_APPEARANCE: Appearance = appearanceSchema.parse({})

/** Lê um JSON qualquer (banco, localStorage) como aparência válida; o que não vale vira padrão. */
export function parseAppearance(value: unknown): Appearance {
  if (typeof value !== 'object' || value === null) return DEFAULT_APPEARANCE
  const result = { ...DEFAULT_APPEARANCE }
  for (const key of Object.keys(DEFAULT_APPEARANCE) as (keyof Appearance)[]) {
    const field = appearanceSchema.shape[key].safeParse((value as Record<string, unknown>)[key])
    if (field.success) (result as Record<string, unknown>)[key] = field.data
  }
  return result
}

export function themeById(id: ThemeId) {
  return THEMES.find((t) => t.id === id) ?? THEMES[1]
}

/** O que da aparência exige o plano Pro (vazio = tudo liberado no grátis). */
export function proFeaturesUsed(a: Appearance): string[] {
  const used: string[] = []
  if (a.theme !== 'system' && themeById(a.theme).tier === 'pro') used.push(`tema ${themeById(a.theme).name}`)
  if (a.accent === 'custom') used.push('cor personalizada')
  return used
}

export function accentHex(a: Appearance): string | null {
  if (a.accent === 'custom') return a.customAccent
  return ACCENTS.find((x) => x.id === a.accent)?.hex ?? null
}
