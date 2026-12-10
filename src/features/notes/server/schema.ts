import { z } from 'zod'
import type { JSONContent } from '@tiptap/react'

const contentSchema = z.custom<JSONContent>(
  (v) =>
    typeof v === 'object' &&
    v !== null &&
    !Array.isArray(v) &&
    (v as { type?: unknown }).type === 'doc',
  { message: 'Conteúdo inválido.' }
)

export const createNoteSchema = z.object({
  id: z.uuid(),
  content: contentSchema,
  folderId: z.uuid().nullable().default(null),
})

export const updateNoteContentSchema = z.object({
  id: z.uuid(),
  /** Versão do servidor em que a edição local se baseou. */
  baseVersion: z.number().int().min(1),
  content: contentSchema,
})

export const setNoteFlagsSchema = z
  .object({
    id: z.uuid(),
    isFavorite: z.boolean().optional(),
    isPinned: z.boolean().optional(),
  })
  .refine((d) => d.isFavorite !== undefined || d.isPinned !== undefined, {
    message: 'Nada para atualizar.',
  })

export const moveNoteSchema = z.object({
  id: z.uuid(),
  folderId: z.uuid().nullable(),
})

export const noteIdSchema = z.object({ id: z.uuid() })

export type CreateNoteInput = z.input<typeof createNoteSchema>
export type UpdateNoteContentInput = z.input<typeof updateNoteContentSchema>
export type SetNoteFlagsInput = z.input<typeof setNoteFlagsSchema>
export type MoveNoteInput = z.input<typeof moveNoteSchema>
export type NoteIdInput = z.input<typeof noteIdSchema>
