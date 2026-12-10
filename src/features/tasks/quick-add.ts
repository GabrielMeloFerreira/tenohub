import { normalize } from '@/features/search/search'

/*
 * Adição rápida em linguagem natural:
 *   "Ligar para o cliente amanhã !alta"  → título "Ligar para o cliente", prazo amanhã, alta
 *   "Pagar boleto até sexta"             → prazo na próxima sexta
 *   "Entregar relatório 25/12 !urgente"  → prazo 25/12
 * Datas, prioridades e preposições reconhecidas saem do título.
 */

export type QuickTask = {
  title: string
  dueAt: Date | null
  priority: number | null
  /** Trechos reconhecidos, para mostrar como etiquetas enquanto digita. */
  matched: string[]
}

const PRIORITIES: Record<string, number> = { urgente: 4, alta: 3, media: 2, baixa: 1 }
const WEEKDAYS: Record<string, number> = {
  domingo: 0,
  segunda: 1,
  terca: 2,
  quarta: 3,
  quinta: 4,
  sexta: 5,
  sabado: 6,
}
const PREPOSITIONS = new Set(['ate', 'na', 'no', 'dia', 'em', 'para', 'pra'])

function noonIn(days: number, now: Date) {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, 12)
}

export function parseQuickTask(text: string, now = new Date()): QuickTask {
  const tokens = text.trim().split(/\s+/).filter(Boolean)
  const norm = tokens.map((t) => normalize(t).replace(/[.,;:!?]+$/, ''))
  const used = new Array<boolean>(tokens.length).fill(false)
  const matched: string[] = []
  let dueAt: Date | null = null
  let priority: number | null = null

  const take = (from: number, count: number, date?: Date) => {
    for (let k = from; k < from + count; k++) used[k] = true
    matched.push(tokens.slice(from, from + count).join(' '))
    if (date && !dueAt) {
      dueAt = date
      // "até sexta", "dia 25/12": a preposição sai junto.
      if (from > 0 && !used[from - 1] && PREPOSITIONS.has(norm[from - 1])) used[from - 1] = true
    }
  }

  for (let i = 0; i < tokens.length; i++) {
    if (used[i]) continue
    const word = norm[i]

    const prio = /^!(urgente|alta|media|baixa)$/.exec(normalize(tokens[i]).replace(/[.,;]+$/, ''))
    if (prio) {
      priority ??= PRIORITIES[prio[1]]
      take(i, 1)
      continue
    }
    if (dueAt) continue

    if (word === 'depois' && norm[i + 1] === 'de' && norm[i + 2] === 'amanha') {
      take(i, 3, noonIn(2, now))
    } else if (word === 'hoje') {
      take(i, 1, noonIn(0, now))
    } else if (word === 'amanha') {
      take(i, 1, noonIn(1, now))
    } else if (word === 'proxima' && norm[i + 1] === 'semana') {
      take(i, 2, noonIn(7, now))
    } else if (word === 'em' && /^\d{1,3}$/.test(norm[i + 1] ?? '') && /^dias?$/.test(norm[i + 2] ?? '')) {
      take(i, 3, noonIn(Number(norm[i + 1]), now))
    } else if (word.replace(/-feira$/, '') in WEEKDAYS) {
      const target = WEEKDAYS[word.replace(/-feira$/, '')]
      const ahead = ((target - now.getDay() + 7) % 7) || 7 // sempre a próxima
      take(i, 1, noonIn(ahead, now))
    } else {
      const dm = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/.exec(word)
      if (dm) {
        const day = Number(dm[1])
        const month = Number(dm[2]) - 1
        let year = dm[3] ? Number(dm[3].length === 2 ? `20${dm[3]}` : dm[3]) : now.getFullYear()
        let date = new Date(year, month, day, 12)
        const valid = date.getMonth() === month && date.getDate() === day
        // Sem ano e já passou: é do ano que vem.
        if (valid && !dm[3] && date < noonIn(0, now)) {
          year += 1
          date = new Date(year, month, day, 12)
        }
        if (valid) take(i, 1, date)
      }
    }
  }

  const title = tokens.filter((_, i) => !used[i]).join(' ').trim()
  // Só data/prioridade, sem título: mantém o texto como título.
  return title ? { title, dueAt, priority, matched } : { title: text.trim(), dueAt: null, priority: null, matched: [] }
}
