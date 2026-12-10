'use client'

import { useCallback, useMemo } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'

import { newId } from '@/lib/id'
import { mutate } from '@/lib/mutate'
import { mutationKeys, queryKeys } from '@/lib/query-keys'
import { orderAtEnd } from '../model'
import { fetchTasks, type TaskPatch, type UpdateTaskVars } from '../query'
import type { Task } from '../types'

const EMPTY: Task[] = []

export type NewTaskInput = TaskPatch & { title: string }

export function useTasks(initialTasks?: Task[]) {
  const qc = useQueryClient()

  const { data: tasks = EMPTY } = useQuery({
    queryKey: queryKeys.tasks.list(),
    queryFn: ({ signal }) => fetchTasks(qc, signal),
    initialData: initialTasks,
    initialDataUpdatedAt: 0,
  })

  const createTask = useCallback(
    (input: NewTaskInput) => {
      const title = input.title.trim()
      if (!title) return null
      const current = qc.getQueryData<Task[]>(queryKeys.tasks.list()) ?? []
      const status = input.status ?? 'todo'
      const now = new Date()
      const task: Task = {
        id: newId(),
        userId: '',
        noteId: input.noteId ?? null,
        title: title.slice(0, 500),
        description: input.description ?? '',
        status,
        priority: input.priority ?? 0,
        sortOrder: input.sortOrder ?? orderAtEnd(current.filter((t) => t.status === status)),
        startAt: input.startAt ?? null,
        dueAt: input.dueAt ?? null,
        completedAt: status === 'done' ? now : null,
        createdAt: now,
        updatedAt: now,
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
