'use client'

import { useCallback, useMemo } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'

import { newId } from '@/lib/id'
import { mutate } from '@/lib/mutate'
import { mutationKeys, queryKeys } from '@/lib/query-keys'
import { useUiStore } from '@/stores/ui-store'
import { byTagName, fetchTagLinks, fetchTags } from '../query'
import type { NoteTagLink, Tag } from '../types'

const EMPTY_TAGS: Tag[] = []
const EMPTY_LINKS: NoteTagLink[] = []
const NO_TAGS: Tag[] = []

export function normalizeTagName(raw: string): string {
  return raw.trim().replace(/^#+/, '').trim()
}

export function useTags(initialTags?: Tag[], initialLinks?: NoteTagLink[]) {
  const qc = useQueryClient()

  const { data: tags = EMPTY_TAGS } = useQuery({
    queryKey: queryKeys.tags.list(),
    queryFn: ({ signal }) => fetchTags(qc, signal),
    initialData: initialTags,
    initialDataUpdatedAt: 0,
  })

  const { data: links = EMPTY_LINKS } = useQuery({
    queryKey: queryKeys.tags.links(),
    queryFn: ({ signal }) => fetchTagLinks(qc, signal),
    initialData: initialLinks,
    initialDataUpdatedAt: 0,
  })

  const tagsByNoteId = useMemo(() => {
    const map = new Map<string, Tag[]>()
    const tagMap = new Map(tags.map((t) => [t.id, t]))

    for (const link of links) {
      const tag = tagMap.get(link.tagId)
      if (!tag) continue
      const list = map.get(link.noteId) ?? []
      list.push(tag)
      map.set(link.noteId, list)
    }
    for (const list of map.values()) list.sort(byTagName)
    return map
  }, [tags, links])

  /** ids das notas de cada tag (para filtro e contagem). */
  const noteIdsByTagId = useMemo(() => {
    const map = new Map<string, Set<string>>()
    for (const link of links) {
      const set = map.get(link.tagId) ?? new Set<string>()
      set.add(link.noteId)
      map.set(link.tagId, set)
    }
    return map
  }, [links])

  const getTagsForNote = useCallback(
    (noteId: string) => tagsByNoteId.get(noteId) ?? NO_TAGS,
    [tagsByNoteId]
  )

  const addTagToNote = useCallback(
    (noteId: string, rawName: string) => {
      const name = normalizeTagName(rawName)
      if (!name || name.length > 40) return false

      const lower = name.toLowerCase()
      if (getTagsForNote(noteId).some((t) => t.name.toLowerCase() === lower)) return false

      const existing = tags.find((t) => t.name.toLowerCase() === lower)
      mutate(qc, mutationKeys.tags.addToNote, {
        noteId,
        tagId: existing?.id ?? newId(),
        name: existing?.name ?? name,
      })
      return true
    },
    [qc, getTagsForNote, tags]
  )

  const removeTagFromNote = useCallback(
    (noteId: string, tagId: string) => mutate(qc, mutationKeys.tags.removeFromNote, { noteId, tagId }),
    [qc]
  )

  /** Renomeia; devolve mensagem de erro se o nome for inválido ou já existir. */
  const renameTag = useCallback(
    (id: string, rawName: string): string | null => {
      const name = normalizeTagName(rawName)
      if (!name) return 'Informe um nome.'
      if (name.length > 40) return 'Tag muito longa.'
      const lower = name.toLowerCase()
      if (tags.some((t) => t.id !== id && t.name.toLowerCase() === lower)) {
        return 'Já existe uma tag com esse nome.'
      }
      mutate(qc, mutationKeys.tags.rename, { id, name })
      return null
    },
    [qc, tags]
  )

  const deleteTag = useCallback(
    (id: string) => {
      const { listFilter, setListFilter } = useUiStore.getState()
      if (listFilter.kind === 'tag' && listFilter.id === id) setListFilter({ kind: 'all' })
      mutate(qc, mutationKeys.tags.delete, { id })
    },
    [qc]
  )

  /** Tags do usuário que ainda não estão na nota (sugestões do campo de tag). */
  const suggestionsForNote = useCallback(
    (noteId: string, query: string) => {
      const onNote = new Set(getTagsForNote(noteId).map((t) => t.id))
      const q = normalizeTagName(query).toLowerCase()
      return tags
        .filter((t) => !onNote.has(t.id))
        .filter((t) => !q || t.name.toLowerCase().includes(q))
        .slice(0, 8)
    },
    [getTagsForNote, tags]
  )

  return useMemo(
    () => ({
      tags,
      noteIdsByTagId,
      getTagsForNote,
      addTagToNote,
      removeTagFromNote,
      renameTag,
      deleteTag,
      suggestionsForNote,
    }),
    [
      tags,
      noteIdsByTagId,
      getTagsForNote,
      addTagToNote,
      removeTagFromNote,
      renameTag,
      deleteTag,
      suggestionsForNote,
    ]
  )
}
