import { z } from 'zod'

export const tagNameSchema = z
  .string()
  .trim()
  .transform((s) => s.replace(/^#+/, '').trim())
  .pipe(z.string().min(1, 'Informe um nome.').max(40, 'Tag muito longa.'))

export const addTagToNoteSchema = z.object({
  noteId: z.uuid(),
  tagId: z.uuid(),
  name: tagNameSchema,
})

export const removeTagFromNoteSchema = z.object({
  noteId: z.uuid(),
  tagId: z.uuid(),
})

export const renameTagSchema = z.object({
  id: z.uuid(),
  name: tagNameSchema,
})

export const tagIdSchema = z.object({ id: z.uuid() })

export type AddTagToNoteInput = z.input<typeof addTagToNoteSchema>
export type RemoveTagFromNoteInput = z.input<typeof removeTagFromNoteSchema>
export type RenameTagInput = z.input<typeof renameTagSchema>
export type TagIdInput = z.input<typeof tagIdSchema>
