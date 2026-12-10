import { z } from 'zod'

import type { ChecklistItem } from '@/server/db/schema'

/*
 * Automações simples das tarefas, no formato "quando <gatilho>, então <ação>".
 *
 * Rodam no cliente, no momento da mudança: o resultado vai para o servidor junto com a
 * própria mudança, numa escrita só (funciona offline e não "pisca"). Uma passada pode
 * disparar outra (ex.: checklist concluído → mover para Concluída → ...), até 3 níveis,
 * e cada regra roda no máximo uma vez por mudança.
 */

export const triggerSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('created') }),
  z.object({ type: z.literal('moved_to_column'), columnId: z.uuid() }),
  z.object({ type: z.literal('checklist_completed') }),
  z.object({ type: z.literal('priority_set'), priority: z.number().int().min(1).max(4) }),
])

export const actionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('move_to_column'), columnId: z.uuid() }),
  z.object({ type: z.literal('set_priority'), priority: z.number().int().min(0).max(4) }),
  // Prazo daqui a N dias, só se a tarefa ainda não tiver prazo.
  z.object({ type: z.literal('set_due_if_empty'), days: z.number().int().min(0).max(365) }),
  z.object({ type: z.literal('set_start_today') }),
  z.object({ type: z.literal('complete_checklist') }),
])

export type AutomationTrigger = z.infer<typeof triggerSchema>
export type AutomationAction = z.infer<typeof actionSchema>

export type Automation = {
  id: string
  trigger: AutomationTrigger
  action: AutomationAction
  enabled: boolean
}

export type AutomationColumn = { id: string; name: string; category: 'todo' | 'doing' | 'done' }

/** O que as automações olham e podem mudar numa tarefa. */
export type AutomatableTask = {
  columnId: string | null
  status: 'todo' | 'doing' | 'done'
  priority: number
  startAt: Date | null
  dueAt: Date | null
  checklist: ChecklistItem[]
}

export type AutomationPatch = Partial<AutomatableTask>

const MAX_PASSES = 3

function checklistDone(list: ChecklistItem[]) {
  return list.length > 0 && list.every((i) => i.done)
}

function noonIn(days: number, now: Date) {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, 12)
}

function fires(trigger: AutomationTrigger, before: AutomatableTask | null, after: AutomatableTask) {
  switch (trigger.type) {
    case 'created':
      return before === null
    case 'moved_to_column':
      return after.columnId === trigger.columnId && before?.columnId !== trigger.columnId
    case 'checklist_completed':
      return checklistDone(after.checklist) && !(before && checklistDone(before.checklist))
    case 'priority_set':
      return after.priority === trigger.priority && before?.priority !== trigger.priority
  }
}

function perform(
  action: AutomationAction,
  task: AutomatableTask,
  columns: AutomationColumn[],
  now: Date
): AutomationPatch | null {
  switch (action.type) {
    case 'move_to_column': {
      const column = columns.find((c) => c.id === action.columnId)
      if (!column || task.columnId === column.id) return null
      return { columnId: column.id, status: column.category }
    }
    case 'set_priority':
      return task.priority === action.priority ? null : { priority: action.priority }
    case 'set_due_if_empty':
      return task.dueAt ? null : { dueAt: noonIn(action.days, now) }
    case 'set_start_today': {
      const start = noonIn(0, now)
      // Não deixa o início passar do prazo.
      if (task.dueAt && task.dueAt.getTime() < start.getTime()) return null
      return task.startAt ? null : { startAt: start }
    }
    case 'complete_checklist':
      return task.checklist.some((i) => !i.done)
        ? { checklist: task.checklist.map((i) => ({ ...i, done: true })) }
        : null
  }
}

/**
 * Roda as automações sobre uma mudança (`before` → `after`; `before` null = criação).
 * Devolve o patch extra e as regras que agiram (para avisar o usuário).
 */
export function runAutomations(
  before: AutomatableTask | null,
  after: AutomatableTask,
  rules: Automation[],
  columns: AutomationColumn[],
  now = new Date()
): { patch: AutomationPatch; applied: Automation[] } {
  const applied: Automation[] = []
  let patch: AutomationPatch = {}
  let prev = before
  let current = after

  for (let pass = 0; pass < MAX_PASSES; pass++) {
    let changed = false
    const next = { ...current }
    for (const rule of rules) {
      if (!rule.enabled || applied.includes(rule)) continue
      if (!fires(rule.trigger, prev, current)) continue
      const result = perform(rule.action, next, columns, now)
      if (!result) continue
      Object.assign(next, result)
      patch = { ...patch, ...result }
      applied.push(rule)
      changed = true
    }
    if (!changed) break
    prev = current
    current = next
  }

  return { patch, applied }
}

/* ── Textos para a interface ─────────────────────────────────────────────── */

const PRIORITY_NAMES = ['sem prioridade', 'baixa', 'média', 'alta', 'urgente']

function columnName(columns: AutomationColumn[], id: string) {
  return columns.find((c) => c.id === id)?.name ?? '(coluna apagada)'
}

export function describeTrigger(t: AutomationTrigger, columns: AutomationColumn[]) {
  switch (t.type) {
    case 'created':
      return 'uma tarefa for criada'
    case 'moved_to_column':
      return `a tarefa entrar em “${columnName(columns, t.columnId)}”`
    case 'checklist_completed':
      return 'o checklist for todo concluído'
    case 'priority_set':
      return `a prioridade virar ${PRIORITY_NAMES[t.priority]}`
  }
}

export function describeAction(a: AutomationAction, columns: AutomationColumn[]) {
  switch (a.type) {
    case 'move_to_column':
      return `mover para “${columnName(columns, a.columnId)}”`
    case 'set_priority':
      return `definir prioridade ${PRIORITY_NAMES[a.priority]}`
    case 'set_due_if_empty':
      return a.days === 0
        ? 'definir prazo para hoje (se não tiver)'
        : a.days === 1
          ? 'definir prazo para amanhã (se não tiver)'
          : `definir prazo para daqui a ${a.days} dias (se não tiver)`
    case 'set_start_today':
      return 'marcar o início como hoje'
    case 'complete_checklist':
      return 'marcar todo o checklist como feito'
  }
}

/** Uma automação aponta para uma coluna que não existe mais? */
export function automationIsBroken(rule: Automation, columns: AutomationColumn[]) {
  const ids = new Set(columns.map((c) => c.id))
  if (rule.trigger.type === 'moved_to_column' && !ids.has(rule.trigger.columnId)) return true
  if (rule.action.type === 'move_to_column' && !ids.has(rule.action.columnId)) return true
  return false
}

/** Quantas automações ativas o plano grátis permite. */
export const FREE_AUTOMATION_LIMIT = 3
