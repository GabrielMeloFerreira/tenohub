import { z } from 'zod'

import { FOLDER_COLORS } from '../colors'

const nameSchema = z.string().trim().min(1, 'Informe um nome.').max(120, 'Nome muito longo.')

export const createFolderSchema = z.object({
  id: z.uuid(),
  name: nameSchema,
  color: z.enum(FOLDER_COLORS).default('gray'),
})

export const updateFolderSchema = z
  .object({
    id: z.uuid(),
    name: nameSchema.optional(),
    color: z.enum(FOLDER_COLORS).optional(),
  })
  .refine((d) => d.name !== undefined || d.color !== undefined, {
    message: 'Nada para atualizar.',
  })

export const reorderFoldersSchema = z.object({
  ids: z.array(z.uuid()).max(500),
})

export const folderIdSchema = z.object({ id: z.uuid() })

export type CreateFolderInput = z.input<typeof createFolderSchema>
export type UpdateFolderInput = z.input<typeof updateFolderSchema>
export type ReorderFoldersInput = z.input<typeof reorderFoldersSchema>
export type FolderIdInput = z.input<typeof folderIdSchema>
