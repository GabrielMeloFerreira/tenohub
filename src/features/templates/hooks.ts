'use client'

import { useCallback } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'

import { newId } from '@/lib/id'
import { toast } from '@/lib/toast'
import { createTemplate, deleteTemplate, listTemplates } from './server/actions'
import type { UserTemplate } from './types'

const KEY = ['templates', 'list'] as const
const EMPTY: UserTemplate[] = []

/** Modelos do usuário (Pro). Precisa de internet para criar e apagar. */
export function useUserTemplates() {
  const qc = useQueryClient()
  const { data = EMPTY } = useQuery({
    queryKey: KEY,
    queryFn: async () => {
      const r = await listTemplates()
      return r.ok ? r.templates.map((t) => ({ ...t, createdAt: new Date(t.createdAt) })) : EMPTY
    },
    staleTime: 5 * 60_000,
  })

  const save = useCallback(
    async (input: Omit<UserTemplate, 'id' | 'createdAt'>) => {
      const id = newId()
      try {
        const r = await createTemplate({ id, ...input } as Parameters<typeof createTemplate>[0])
        if (!r.ok) {
          toast(r.message, { type: 'error' })
          return false
        }
        await qc.invalidateQueries({ queryKey: KEY })
        toast(`Modelo "${input.name}" salvo`, { type: 'success', description: 'Ele aparece em Modelos, em "Seus modelos".' })
        return true
      } catch {
        toast('Sem conexão: não foi possível salvar o modelo.', { type: 'error' })
        return false
      }
    },
    [qc]
  )

  const remove = useCallback(
    async (id: string) => {
      qc.setQueryData<UserTemplate[]>(KEY, (prev = []) => prev.filter((t) => t.id !== id))
      try {
        await deleteTemplate({ id })
      } finally {
        void qc.invalidateQueries({ queryKey: KEY })
      }
    },
    [qc]
  )

  return { templates: data, save, remove }
}
