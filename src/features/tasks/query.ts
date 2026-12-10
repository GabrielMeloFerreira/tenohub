import type { QueryClient } from '@tanstack/react-query'

import { unwrap } from '@/lib/action-result'
import { apiGet } from '@/lib/api'
import { hasPendingWrites, markWritten, mergeById } from '@/lib/pending-writes'
import { mutationKeys, queryKeys } from '@/lib/query-keys'
import * as taskActions from './server/actions'
import type { Task, TaskStatus } from './types'

export type CreateTaskVars = Task
export type TaskPatch = {
  title?: string
  description?: string
  status?: TaskStatus
  priority?: number
  sortOrder?: number
  startAt?: Date | null
  dueAt?: Date | null
  noteId?: string | null
}
export type UpdateTaskVars = { id: string } & TaskPatch
export type TaskIdVars = { id: string }

const listKey = queryKeys.tasks.list()
const getList = (qc: QueryClient) => qc.getQueryData<Task[]>(listKey) ?? []

/** queryFn das tarefas: junta o servidor com o que ainda não sincronizou. */
export async function fetchTasks(qc: QueryClient, signal?: AbortSignal) {
  const startedAt = Date.now()
  const server = await apiGet<Task[]>('/api/tasks', signal)
  return mergeById(server, getList(qc), (id) => hasPendingWrites(qc, 'tasks', id, startedAt))
}

const touched = (id: string) => markWritten('tasks', id)

/** Aplica um patch como o servidor faria (inclusive completedAt ao concluir/reabrir). */
export function applyTaskPatch(task: Task, patch: TaskPatch): Task {
  const next: Task = { ...task, ...patch, updatedAt: new Date() }
  if (patch.status && patch.status !== task.status) {
    next.completedAt = patch.status === 'done' ? new Date() : null
  }
  return next
}

export function registerTaskMutations(qc: QueryClient) {
  qc.setMutationDefaults(mutationKeys.tasks.create, {
    mutationFn: async (task: CreateTaskVars) =>
      unwrap(
        await taskActions.createTask({
          id: task.id,
          title: task.title,
          description: task.description,
          status: task.status,
          priority: task.priority,
          sortOrder: task.sortOrder,
          startAt: task.startAt,
          dueAt: task.dueAt,
          noteId: task.noteId,
        })
      ),
    onMutate: async (task: CreateTaskVars) => {
      await qc.cancelQueries({ queryKey: listKey })
      qc.setQueryData<Task[]>(listKey, (prev = []) => [...prev.filter((t) => t.id !== task.id), task])
    },
    onError: (_e, task) => {
      qc.setQueryData<Task[]>(listKey, (prev = []) => prev.filter((t) => t.id !== task.id))
    },
    onSettled: (_d, _e, task) => touched(task.id),
    meta: { errorMessage: 'Não foi possível criar a tarefa.' },
  })

  qc.setMutationDefaults(mutationKeys.tasks.update, {
    mutationFn: async (vars: UpdateTaskVars) => unwrap(await taskActions.updateTask(vars)),
    onMutate: async ({ id, ...patch }: UpdateTaskVars) => {
      await qc.cancelQueries({ queryKey: listKey })
      const before = getList(qc).find((t) => t.id === id)
      qc.setQueryData<Task[]>(listKey, (prev = []) =>
        prev.map((t) => (t.id === id ? applyTaskPatch(t, patch) : t))
      )
      return { before }
    },
    onError: (_e, { id }, ctx) => {
      if (!ctx?.before) return
      qc.setQueryData<Task[]>(listKey, (prev = []) => prev.map((t) => (t.id === id ? ctx.before! : t)))
    },
    onSettled: (_d, _e, { id }) => touched(id),
    meta: { errorMessage: 'Não foi possível atualizar a tarefa.' },
  })

  qc.setMutationDefaults(mutationKeys.tasks.delete, {
    mutationFn: async ({ id }: TaskIdVars) => unwrap(await taskActions.deleteTask({ id })),
    onMutate: async ({ id }: TaskIdVars) => {
      await qc.cancelQueries({ queryKey: listKey })
      const task = getList(qc).find((t) => t.id === id)
      qc.setQueryData<Task[]>(listKey, (prev = []) => prev.filter((t) => t.id !== id))
      return { task }
    },
    onError: (_e, _vars, ctx) => {
      if (ctx?.task) qc.setQueryData<Task[]>(listKey, (prev = []) => [...prev, ctx.task!])
    },
    onSettled: (_d, _e, { id }) => touched(id),
    meta: { errorMessage: 'Não foi possível excluir a tarefa.' },
  })
}
