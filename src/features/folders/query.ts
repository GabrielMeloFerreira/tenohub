import type { QueryClient } from '@tanstack/react-query'

import { unwrap } from '@/lib/action-result'
import { apiGet } from '@/lib/api'
import { hasAnyPendingWrites, markWritten } from '@/lib/pending-writes'
import { mutationKeys, queryKeys } from '@/lib/query-keys'
import type { Note } from '@/features/notes/types'
import type { FolderColor } from './colors'
import * as folderActions from './server/actions'
import type { FolderWithCount } from './types'

export type CreateFolderVars = FolderWithCount
export type UpdateFolderVars = { id: string; name?: string; color?: FolderColor }
export type ReorderFoldersVars = { ids: string[] }
export type DeleteFolderVars = { id: string }

const listKey = queryKeys.folders.list()
const notesKey = queryKeys.notes.list()
const getList = (qc: QueryClient) => qc.getQueryData<FolderWithCount[]>(listKey) ?? []

/**
 * queryFn das pastas. Se houver escrita de pasta pendente (ou recém-terminada), mantém
 * o cache: a lista é pequena e o próximo refetch sincroniza. Evita que uma pasta recém-
 * criada suma (e o campo de nome perca o foco) porque a leitura veio antes do save.
 */
export async function fetchFolders(qc: QueryClient, signal?: AbortSignal) {
  const startedAt = Date.now()
  const server = await apiGet<FolderWithCount[]>('/api/folders', signal)
  if (hasAnyPendingWrites(qc, 'folders', startedAt)) return getList(qc)
  return server
}

const touched = (...ids: string[]) => ids.forEach((id) => markWritten('folders', id))

export function registerFolderMutations(qc: QueryClient) {
  qc.setMutationDefaults(mutationKeys.folders.create, {
    mutationFn: async (folder: CreateFolderVars) =>
      unwrap(
        await folderActions.createFolder({
          id: folder.id,
          name: folder.name,
          color: folder.color as FolderColor,
        })
      ),
    onMutate: async (folder: CreateFolderVars) => {
      await qc.cancelQueries({ queryKey: listKey })
      const prev = getList(qc)
      qc.setQueryData<FolderWithCount[]>(listKey, [...prev.filter((f) => f.id !== folder.id), folder])
      return { prev }
    },
    onError: (_e, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(listKey, ctx.prev)
    },
    onSettled: (_d, _e, folder) => touched(folder.id),
    meta: { errorMessage: 'Não foi possível criar a pasta.' },
  })

  qc.setMutationDefaults(mutationKeys.folders.update, {
    mutationFn: async (vars: UpdateFolderVars) => unwrap(await folderActions.updateFolder(vars)),
    onMutate: async ({ id, name, color }: UpdateFolderVars) => {
      await qc.cancelQueries({ queryKey: listKey })
      const before = getList(qc).find((f) => f.id === id)
      qc.setQueryData<FolderWithCount[]>(listKey, (prev = []) =>
        prev.map((f) =>
          f.id === id ? { ...f, ...(name !== undefined && { name }), ...(color && { color }) } : f
        )
      )
      return { before }
    },
    onError: (_e, { id }, ctx) => {
      if (!ctx?.before) return
      qc.setQueryData<FolderWithCount[]>(listKey, (prev = []) =>
        prev.map((f) => (f.id === id ? { ...f, name: ctx.before!.name, color: ctx.before!.color } : f))
      )
    },
    onSettled: (_d, _e, { id }) => touched(id),
    meta: { errorMessage: 'Não foi possível atualizar a pasta.' },
  })

  qc.setMutationDefaults(mutationKeys.folders.reorder, {
    mutationFn: async (vars: ReorderFoldersVars) => unwrap(await folderActions.reorderFolders(vars)),
    onMutate: async ({ ids }: ReorderFoldersVars) => {
      await qc.cancelQueries({ queryKey: listKey })
      const prev = getList(qc)
      const order = new Map(ids.map((id, i) => [id, i]))
      qc.setQueryData<FolderWithCount[]>(
        listKey,
        [...prev]
          .map((f) => ({ ...f, position: order.get(f.id) ?? f.position }))
          .sort((a, b) => a.position - b.position)
      )
      return { prev }
    },
    onError: (_e, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(listKey, ctx.prev)
    },
    onSettled: (_d, _e, { ids }) => touched(...ids),
    meta: { errorMessage: 'Não foi possível reordenar as pastas.' },
  })

  qc.setMutationDefaults(mutationKeys.folders.delete, {
    mutationFn: async ({ id }: DeleteFolderVars) => unwrap(await folderActions.deleteFolder({ id })),
    onMutate: async ({ id }: DeleteFolderVars) => {
      await qc.cancelQueries({ queryKey: listKey })
      await qc.cancelQueries({ queryKey: notesKey })
      const prev = getList(qc)
      const movedNoteIds = (qc.getQueryData<Note[]>(notesKey) ?? [])
        .filter((n) => n.folderId === id)
        .map((n) => n.id)

      qc.setQueryData<FolderWithCount[]>(listKey, prev.filter((f) => f.id !== id))
      // O banco põe folder_id = null nas notas da pasta (ON DELETE SET NULL); o cache
      // precisa refletir isso já, senão as notas somem dos filtros até o próximo fetch.
      qc.setQueryData<Note[]>(notesKey, (notes = []) =>
        notes.map((n) => (n.folderId === id ? { ...n, folderId: null } : n))
      )
      return { prev, movedNoteIds }
    },
    onError: (_e, { id }, ctx) => {
      if (!ctx) return
      qc.setQueryData(listKey, ctx.prev)
      const moved = new Set(ctx.movedNoteIds)
      qc.setQueryData<Note[]>(notesKey, (notes = []) =>
        notes.map((n) => (moved.has(n.id) ? { ...n, folderId: id } : n))
      )
    },
    onSettled: (_d, _e, { id }) => touched(id),
    meta: { errorMessage: 'Não foi possível excluir a pasta.' },
  })
}
