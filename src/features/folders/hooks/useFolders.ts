'use client'

import { useCallback, useMemo } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'

import { newId } from '@/lib/id'
import { mutate } from '@/lib/mutate'
import { mutationKeys, queryKeys } from '@/lib/query-keys'
import { useUiStore } from '@/stores/ui-store'
import type { FolderColor } from '../colors'
import { fetchFolders } from '../query'
import type { FolderWithCount } from '../types'

const EMPTY: FolderWithCount[] = []

export function useFolders(initialFolders?: FolderWithCount[]) {
  const qc = useQueryClient()

  const { data: folders = EMPTY } = useQuery({
    queryKey: queryKeys.folders.list(),
    queryFn: ({ signal }) => fetchFolders(qc, signal),
    initialData: initialFolders,
    initialDataUpdatedAt: 0,
  })

  const createFolder = useCallback(
    (name: string, color: FolderColor = 'gray') => {
      const current = qc.getQueryData<FolderWithCount[]>(queryKeys.folders.list()) ?? []
      const folder: FolderWithCount = {
        id: newId(),
        userId: '',
        name,
        color,
        position: current.reduce((max, f) => Math.max(max, f.position), -1) + 1,
        createdAt: new Date(),
        deletedAt: null,
        noteCount: 0,
      }
      mutate(qc, mutationKeys.folders.create, folder)
      return folder.id
    },
    [qc]
  )

  const renameFolder = useCallback(
    (id: string, name: string) => mutate(qc, mutationKeys.folders.update, { id, name }),
    [qc]
  )

  const setFolderColor = useCallback(
    (id: string, color: FolderColor) => mutate(qc, mutationKeys.folders.update, { id, color }),
    [qc]
  )

  const reorderFolders = useCallback(
    (ids: string[]) => mutate(qc, mutationKeys.folders.reorder, { ids }),
    [qc]
  )

  const deleteFolder = useCallback(
    (id: string) => {
      const { listFilter, setListFilter } = useUiStore.getState()
      if (listFilter.kind === 'folder' && listFilter.id === id) setListFilter({ kind: 'all' })
      mutate(qc, mutationKeys.folders.delete, { id })
    },
    [qc]
  )

  return useMemo(
    () => ({ folders, createFolder, renameFolder, setFolderColor, reorderFolders, deleteFolder }),
    [folders, createFolder, renameFolder, setFolderColor, reorderFolders, deleteFolder]
  )
}
