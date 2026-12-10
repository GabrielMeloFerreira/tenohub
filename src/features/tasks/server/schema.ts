import { z } from 'zod'

export const TASK_STATUSES = ['todo', 'doing', 'done'] as const

const titleSchema = z.string().trim().min(1, 'Informe a tarefa.').max(500, 'Tarefa muito longa.')
const descriptionSchema = z.string().max(10_000, 'Descrição muito longa.')
const prioritySchema = z.number().int().min(0).max(4)
const statusSchema = z.enum(TASK_STATUSES)

function datesInOrder(d: { startAt?: Date | null; dueAt?: Date | null }) {
  return !d.startAt || !d.dueAt || d.startAt.getTime() <= d.dueAt.getTime()
}
const DATE_ORDER = { message: 'O início precisa ser antes do prazo.', path: ['startAt'] }

export const createTaskSchema = z
  .object({
    id: z.uuid(),
    title: titleSchema,
    description: descriptionSchema.default(''),
    status: statusSchema.default('todo'),
    priority: prioritySchema.default(0),
    sortOrder: z.number().finite().default(0),
    startAt: z.date().nullable().default(null),
    dueAt: z.date().nullable().default(null),
    noteId: z.uuid().nullable().default(null),
  })
  .refine(datesInOrder, DATE_ORDER)

export const updateTaskSchema = z
  .object({
    id: z.uuid(),
    title: titleSchema.optional(),
    description: descriptionSchema.optional(),
    status: statusSchema.optional(),
    priority: prioritySchema.optional(),
    sortOrder: z.number().finite().optional(),
    startAt: z.date().nullable().optional(),
    dueAt: z.date().nullable().optional(),
    noteId: z.uuid().nullable().optional(),
  })
  .refine((d) => Object.keys(d).some((k) => k !== 'id' && d[k as keyof typeof d] !== undefined), {
    message: 'Nada para atualizar.',
  })
  .refine(datesInOrder, DATE_ORDER)

export const taskIdSchema = z.object({ id: z.uuid() })

export type CreateTaskInput = z.input<typeof createTaskSchema>
export type UpdateTaskInput = z.input<typeof updateTaskSchema>
export type TaskIdInput = z.input<typeof taskIdSchema>
