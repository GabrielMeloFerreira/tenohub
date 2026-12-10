import type { QueryClient } from '@tanstack/react-query'

import { unwrap } from '@/lib/action-result'
import { apiGet } from '@/lib/api'
import { hasAnyPendingWrites, markWritten } from '@/lib/pending-writes'
import { mutationKeys, queryKeys } from '@/lib/query-keys'
import * as tagActions from './server/actions'
import type { NoteTagLink, Tag } from './types'

export type AddTagToNoteVars = { noteId: string; tagId: string; name: string }
export type RemoveTagFromNoteVars = { noteId: string; tagId: string }
export type RenameTagVars = { id: string; name: string }
export type TagIdVars = { id: string }

const tagsKey = queryKeys.tags.list()
const linksKey = queryKeys.tags.links()

const getTags = (qc: QueryClient) => qc.getQueryData<Tag[]>(tagsKey) ?? []
const getLinks = (qc: QueryClient) => qc.getQueryData<NoteTagLink[]>(linksKey) ?? []

export const byTagName = (a: Tag, b: Tag) => a.name.localeCompare(b.name, 'pt-BR')

/*
 * Tags e vínculos: com escrita de tag pendente (ou recém-terminada), o refetch mantém o
 * cache — o próximo traz o estado do servidor já com ela.
 */
export async function fetchTags(qc: QueryClient, signal?: AbortSignal) {
  const startedAt = Date.now()
  const server = await apiGet<Tag[]>('/api/tags', signal)
  return hasAnyPendingWrites(qc, 'tags', startedAt) ? getTags(qc) : server
}

export async function fetchTagLinks(qc: QueryClient, signal?: AbortSignal) {
  const startedAt = Date.now()
  const server = await apiGet<NoteTagLink[]>('/api/tags/links', signal)
  return hasAnyPendingWrites(qc, 'tags', startedAt) ? getLinks(qc) : server
}

const touched = (id: string) => markWritten('tags', id)

export function registerTagMutations(qc: QueryClient) {
  qc.setMutationDefaults(mutationKeys.tags.addToNote, {
    mutationFn: async (vars: AddTagToNoteVars) => unwrap(await tagActions.addTagToNote(vars)),
    onMutate: async (vars: AddTagToNoteVars) => {
      await Promise.all([
        qc.cancelQueries({ queryKey: tagsKey }),
        qc.cancelQueries({ queryKey: linksKey }),
      ])

      const prevTags = getTags(qc)
      const prevLinks = getLinks(qc)

      const nameKey = vars.name.toLowerCase()
      const existing = prevTags.find((t) => t.name.toLowerCase() === nameKey)
      const tagId = existing?.id ?? vars.tagId

      if (!existing) {
        const tag: Tag = { id: tagId, userId: '', name: vars.name }
        qc.setQueryData<Tag[]>(tagsKey, [...prevTags, tag].sort(byTagName))
      }

      const alreadyLinked = prevLinks.some((l) => l.noteId === vars.noteId && l.tagId === tagId)
      if (!alreadyLinked) {
        qc.setQueryData<NoteTagLink[]>(linksKey, [...prevLinks, { noteId: vars.noteId, tagId }])
      }

      return { prevTags, prevLinks }
    },
    onSuccess: (result, vars) => {
      // Outro dispositivo pode ter criado a mesma tag antes: adota o id do servidor.
      if (result.tagId === vars.tagId) return
      qc.setQueryData<Tag[]>(tagsKey, (prev = []) => {
        const withoutLocal = prev.filter((t) => t.id !== vars.tagId)
        return withoutLocal.some((t) => t.id === result.tagId)
          ? withoutLocal
          : [...withoutLocal, { id: result.tagId, userId: '', name: result.name }].sort(byTagName)
      })
      qc.setQueryData<NoteTagLink[]>(linksKey, (prev = []) => {
        const next = prev.map((l) => (l.tagId === vars.tagId ? { ...l, tagId: result.tagId } : l))
        return next.filter(
          (l, i) => next.findIndex((o) => o.noteId === l.noteId && o.tagId === l.tagId) === i
        )
      })
    },
    onError: (_e, _vars, ctx) => {
      if (!ctx) return
      qc.setQueryData(tagsKey, ctx.prevTags)
      qc.setQueryData(linksKey, ctx.prevLinks)
    },
    onSettled: (_d, _e, vars) => touched(vars.tagId),
    meta: { errorMessage: 'Não foi possível adicionar a tag.' },
  })

  qc.setMutationDefaults(mutationKeys.tags.removeFromNote, {
    mutationFn: async (vars: RemoveTagFromNoteVars) =>
      unwrap(await tagActions.removeTagFromNote(vars)),
    onMutate: async (vars: RemoveTagFromNoteVars) => {
      await qc.cancelQueries({ queryKey: linksKey })
      const removed = getLinks(qc).some((l) => l.noteId === vars.noteId && l.tagId === vars.tagId)
      qc.setQueryData<NoteTagLink[]>(linksKey, (prev = []) =>
        prev.filter((l) => !(l.noteId === vars.noteId && l.tagId === vars.tagId))
      )
      return { removed }
    },
    onError: (_e, vars, ctx) => {
      if (ctx?.removed) qc.setQueryData<NoteTagLink[]>(linksKey, (prev = []) => [...prev, vars])
    },
    onSettled: (_d, _e, vars) => touched(vars.tagId),
    meta: { errorMessage: 'Não foi possível remover a tag.' },
  })

  qc.setMutationDefaults(mutationKeys.tags.rename, {
    mutationFn: async (vars: RenameTagVars) => unwrap(await tagActions.renameTag(vars)),
    onMutate: async ({ id, name }: RenameTagVars) => {
      await qc.cancelQueries({ queryKey: tagsKey })
      const before = getTags(qc).find((t) => t.id === id)
      qc.setQueryData<Tag[]>(tagsKey, (prev = []) =>
        prev.map((t) => (t.id === id ? { ...t, name } : t)).sort(byTagName)
      )
      return { before }
    },
    onError: (_e, { id }, ctx) => {
      if (!ctx?.before) return
      qc.setQueryData<Tag[]>(tagsKey, (prev = []) =>
        prev.map((t) => (t.id === id ? ctx.before! : t)).sort(byTagName)
      )
    },
    onSettled: (_d, _e, { id }) => touched(id),
  })

  qc.setMutationDefaults(mutationKeys.tags.delete, {
    mutationFn: async ({ id }: TagIdVars) => unwrap(await tagActions.deleteTag({ id })),
    onMutate: async ({ id }: TagIdVars) => {
      await Promise.all([
        qc.cancelQueries({ queryKey: tagsKey }),
        qc.cancelQueries({ queryKey: linksKey }),
      ])
      const prevTags = getTags(qc)
      const prevLinks = getLinks(qc)
      qc.setQueryData<Tag[]>(tagsKey, prevTags.filter((t) => t.id !== id))
      qc.setQueryData<NoteTagLink[]>(linksKey, prevLinks.filter((l) => l.tagId !== id))
      return { prevTags, prevLinks }
    },
    onError: (_e, _vars, ctx) => {
      if (!ctx) return
      qc.setQueryData(tagsKey, ctx.prevTags)
      qc.setQueryData(linksKey, ctx.prevLinks)
    },
    onSettled: (_d, _e, { id }) => touched(id),
    meta: { errorMessage: 'Não foi possível excluir a tag.' },
  })
}
