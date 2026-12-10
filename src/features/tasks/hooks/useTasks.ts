'use client'

import { useCallback, useMemo } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'

import { newId } from '@/lib/id'
import { mutate } from '@/lib/mutate'
import { mutationKeys, queryKeys } from '@/lib/query-keys'
import { fetchTasks, type UpdateTaskVars } from '../query'
import type { Task } from '../types'

const EMPTY: Task[] = []

export function useTasks(initialTasks?: Task[]) {
  const qc = useQueryClient()

  const { data: tasks = EMPTY } = useQuery({
    queryKey: queryKeys.tasks.list(),
    queryFn: ({ signal }) => fetchTasks(qc, signal),
    initialData: initialTasks,
    initialDataUpdatedAt: 0,
  })

  const createTask = useCallback(
    (title: string, dueAt: Date | null = null, noteId: string | null = null) => {
      const trimmed = title.trim()
      if (!trimmed) return null
      const task: Task = {
        id: newId(),
        userId: '',
        noteId,
        title: trimmed.slice(0, 500),
        isDone: false,
        dueAt,
        createdAt: new Date(),
        deletedAt: null,
      }
      mutate(qc, mutationKeys.tasks.create, task)
      return task.id
    },
    [qc]
  )

  const updateTask = useCallback(
    (vars: UpdateTaskVars) => mutate(qc, mutationKeys.tasks.update, vars),
    [qc]
  )

  const deleteTask = useCallback((id: string) => mutate(qc, mutationKeys.tasks.delete, { id }), [qc])

  return useMemo(
    () => ({ tasks, createTask, updateTask, deleteTask }),
    [tasks, createTask, updateTask, deleteTask]
  )
}
