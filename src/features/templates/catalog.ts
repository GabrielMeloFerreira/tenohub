import type { JSONContent } from '@tiptap/react'

/*
 * Modelos prontos de nota e de tarefa. Alguns são grátis; o resto e os modelos do
 * próprio usuário ("Salvar como modelo") são Pro. O primeiro bloco da nota é o título.
 */

export type TemplateTier = 'free' | 'pro'

export type NoteTemplate = {
  id: string
  name: string
  description: string
  emoji: string
  tier: TemplateTier
  build: (now: Date) => JSONContent
}

export type TaskTemplateContent = {
  title: string
  description?: string
  priority?: number
  checklist: string[]
}

export type TaskTemplate = {
  id: string
  name: string
  description: string
  emoji: string
  tier: TemplateTier
  content: TaskTemplateContent
}

// Construtores de blocos do editor.
const text = (t: string) => (t ? [{ type: 'text', text: t }] : undefined)
const p = (t = ''): JSONContent => ({ type: 'paragraph', content: text(t) })
const h = (level: 2 | 3, t: string): JSONContent => ({ type: 'heading', attrs: { level }, content: text(t) })
const li = (t = ''): JSONContent => ({ type: 'listItem', content: [p(t)] })
const bullets = (...items: string[]): JSONContent => ({ type: 'bulletList', content: items.map(li) })
const numbered = (...items: string[]): JSONContent => ({ type: 'orderedList', attrs: { start: 1 }, content: items.map(li) })
const tasks = (...items: string[]): JSONContent => ({
  type: 'taskList',
  content: items.map((t) => ({ type: 'taskItem', attrs: { checked: false }, content: [p(t)] })),
})
const callout = (t: string): JSONContent => ({ type: 'callout', content: [p(t)] })
const quote = (t = ''): JSONContent => ({ type: 'blockquote', content: [p(t)] })
const columns = (...cols: JSONContent[][]): JSONContent => ({
  type: 'columns',
  content: cols.map((content) => ({ type: 'column', content })),
})
const doc = (title: string, ...blocks: JSONContent[]): JSONContent => ({ type: 'doc', content: [p(title), ...blocks] })

const shortDate = (d: Date) => d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })
const longDate = (d: Date) => d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
const mondayOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7))

export const NOTE_TEMPLATES: NoteTemplate[] = [
  {
    id: 'reuniao',
    name: 'Ata de reunião',
    description: 'Participantes, pauta, decisões e próximos passos.',
    emoji: '📝',
    tier: 'free',
    build: (now) =>
      doc(`Reunião — ${shortDate(now)}`, h(2, 'Participantes'), bullets(''), h(2, 'Pauta'), numbered(''), h(2, 'Decisões'), bullets(''), h(2, 'Próximos passos'), tasks('')),
  },
  {
    id: 'diario',
    name: 'Diário',
    description: 'Como foi o dia, o que foi bom e o que vem amanhã.',
    emoji: '📔',
    tier: 'free',
    build: (now) =>
      doc(longDate(now).replace(/^\w/, (c) => c.toUpperCase()), h(3, 'Como estou me sentindo'), p(), h(3, '3 coisas boas de hoje'), numbered('', '', ''), h(3, 'Para amanhã'), tasks('')),
  },
  {
    id: 'compras',
    name: 'Lista de compras',
    description: 'Separada por seção do mercado, para marcar na hora.',
    emoji: '🛒',
    tier: 'free',
    build: () => doc('Compras', h(3, 'Hortifrúti'), tasks(''), h(3, 'Mercearia'), tasks(''), h(3, 'Limpeza e casa'), tasks('')),
  },
  {
    id: 'projeto',
    name: 'Plano de projeto',
    description: 'Objetivo, metas, entregas, riscos e prazos num lugar só.',
    emoji: '🚀',
    tier: 'pro',
    build: () =>
      doc('Projeto: ', callout('Objetivo: o que muda quando este projeto terminar?'), h(2, 'Contexto'), p(), h(2, 'Metas'), bullets(''), h(2, 'Entregas'), tasks(''), h(2, 'Riscos'), bullets(''), h(2, 'Prazos'), bullets('Início: ', 'Entrega: ')),
  },
  {
    id: 'semana',
    name: 'Planejamento da semana',
    description: 'Três prioridades e um espaço para cada dia útil.',
    emoji: '🗓️',
    tier: 'pro',
    build: (now) =>
      doc(
        `Semana de ${shortDate(mondayOf(now))}`,
        h(2, 'Prioridades'),
        tasks('', '', ''),
        ...['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta'].flatMap((d) => [h(3, d), tasks('')]),
        h(2, 'Revisão da semana'),
        p()
      ),
  },
  {
    id: 'estudo',
    name: 'Resumo de estudo',
    description: 'Perguntas ao lado das anotações e um resumo no fim.',
    emoji: '🎓',
    tier: 'pro',
    build: () => doc('Estudo: ', columns([h(3, 'Perguntas'), bullets('')], [h(3, 'Anotações'), p()]), h(2, 'Resumo'), p()),
  },
  {
    id: 'leitura',
    name: 'Notas de leitura',
    description: 'Ideias principais, citações e o que aplicar.',
    emoji: '📚',
    tier: 'pro',
    build: () =>
      doc('Livro: ', bullets('Autor: ', 'Comecei em: '), h(2, 'Ideias principais'), bullets(''), h(2, 'Citações'), quote(), h(2, 'O que vou aplicar'), tasks('')),
  },
  {
    id: 'um-a-um',
    name: 'Conversa 1:1',
    description: 'Para conversas individuais com a equipe ou o gestor.',
    emoji: '🤝',
    tier: 'pro',
    build: (now) =>
      doc(`1:1 — ${shortDate(now)}`, h(2, 'Como você está?'), p(), h(2, 'Conquistas'), bullets(''), h(2, 'Bloqueios'), bullets(''), h(2, 'Combinados'), tasks('')),
  },
  {
    id: 'retro',
    name: 'Retrospectiva',
    description: 'O que foi bem, o que melhorar e as ações.',
    emoji: '🔁',
    tier: 'pro',
    build: (now) => doc(`Retrospectiva — ${shortDate(now)}`, h(2, 'O que foi bem'), bullets(''), h(2, 'O que pode melhorar'), bullets(''), h(2, 'Ações'), tasks('')),
  },
  {
    id: 'viagem',
    name: 'Roteiro de viagem',
    description: 'Datas, hospedagem, roteiro por dia e o que levar.',
    emoji: '✈️',
    tier: 'pro',
    build: () =>
      doc('Viagem para ', callout('Datas: · Hospedagem: · Transporte: '), h(2, 'Roteiro'), h(3, 'Dia 1'), bullets(''), h(3, 'Dia 2'), bullets(''), h(2, 'Levar'), tasks('Documentos', 'Carregadores', ''), h(2, 'Gastos'), bullets('')),
  },
  {
    id: 'brainstorm',
    name: 'Brainstorm',
    description: 'O problema, todas as ideias e as melhores.',
    emoji: '💡',
    tier: 'pro',
    build: () => doc('Ideias: ', callout('Problema: '), h(2, 'Todas as ideias'), bullets(''), h(2, 'As melhores'), numbered(''), h(2, 'Próximo passo'), tasks('')),
  },
  {
    id: 'receita',
    name: 'Receita',
    description: 'Ingredientes para marcar e o modo de preparo.',
    emoji: '🍳',
    tier: 'pro',
    build: () => doc('Receita: ', bullets('Rende: ', 'Tempo: '), h(2, 'Ingredientes'), tasks(''), h(2, 'Modo de preparo'), numbered('')),
  },
]

export const TASK_TEMPLATES: TaskTemplate[] = [
  {
    id: 'revisao-semanal',
    name: 'Revisão da semana',
    description: 'Fechar a semana com a cabeça leve.',
    emoji: '🧹',
    tier: 'free',
    content: {
      title: 'Revisão da semana',
      checklist: ['Esvaziar a caixa de entrada', 'Revisar o calendário da próxima semana', 'Atualizar as tarefas em andamento', 'Escolher 3 prioridades'],
    },
  },
  {
    id: 'preparar-viagem',
    name: 'Preparar viagem',
    description: 'Nada esquecido na hora de sair.',
    emoji: '🧳',
    tier: 'free',
    content: {
      title: 'Preparar a viagem',
      checklist: ['Documentos', 'Reservas confirmadas', 'Fazer a mala', 'Carregadores e adaptador', 'Avisar o banco'],
    },
  },
  {
    id: 'lancamento',
    name: 'Lançar um projeto',
    description: 'Do objetivo à divulgação.',
    emoji: '🚀',
    tier: 'pro',
    content: {
      title: 'Lançar o projeto',
      priority: 3,
      checklist: ['Definir o objetivo', 'Listar as entregas', 'Revisão final', 'Avisar a equipe', 'Publicar', 'Acompanhar os resultados'],
    },
  },
  {
    id: 'mudanca',
    name: 'Mudança de casa',
    description: 'Contratos, contas e caixas.',
    emoji: '📦',
    tier: 'pro',
    content: {
      title: 'Mudança',
      checklist: ['Orçar a transportadora', 'Separar e doar o que não vai', 'Comprar caixas', 'Transferir luz, água e internet', 'Atualizar o endereço nos cadastros', 'Limpar o lugar antigo'],
    },
  },
  {
    id: 'onboarding',
    name: 'Receber alguém no time',
    description: 'Primeira semana sem improviso.',
    emoji: '👋',
    tier: 'pro',
    content: {
      title: 'Integrar a pessoa nova',
      checklist: ['Preparar os acessos', 'Enviar a agenda da primeira semana', 'Apresentar o time', 'Definir a primeira entrega', 'Conversa de uma semana'],
    },
  },
  {
    id: 'evento',
    name: 'Organizar um evento',
    description: 'Lugar, convidados e o dia.',
    emoji: '🎉',
    tier: 'pro',
    content: {
      title: 'Organizar o evento',
      checklist: ['Definir data e orçamento', 'Reservar o lugar', 'Lista de convidados', 'Enviar os convites', 'Comida e bebida', 'Confirmar presença'],
    },
  },
  {
    id: 'conteudo',
    name: 'Publicar um conteúdo',
    description: 'Da pauta à divulgação.',
    emoji: '✍️',
    tier: 'pro',
    content: {
      title: 'Publicar o conteúdo',
      checklist: ['Pauta', 'Rascunho', 'Revisão', 'Imagens', 'Publicar', 'Divulgar'],
    },
  },
]

export const MAX_USER_TEMPLATES = 100
