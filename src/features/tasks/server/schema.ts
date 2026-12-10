import { z } from 'zod'

const titleSchema = z.string().trim().min(1, 'Informe a tarefa.').max(500, 'Tarefa muito longa.')

export const createTaskSchema = z.object({
  id: z.uuid(),
  title: titleSchema,
  dueAt: z.date().nullable().default(null),
  noteId: z.uuid().nullable().default(null),
})

export const updateTaskSchema = z
  .object({
    id: z.uuid(),
    title: titleSchema.optional(),
    isDone: z.boolean().optional(),
    dueAt: z.date().nullable().optional(),
  })
  .refine((d) => d.title !== undefined || d.isDone !== undefined || d.dueAt !== undefined, {
    message: 'Nada para atualizar.',
  })

export const taskIdSchema = z.object({ id: z.uuid() })

export type CreateTaskInput = z.input<typeof createTaskSchema>
export type UpdateTaskInput = z.input<typeof updateTaskSchema>
export type TaskIdInput = z.input<typeof taskIdSchema>
