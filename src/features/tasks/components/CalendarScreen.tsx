'use client'

import { useCallback } from 'react'

import type { Note } from '@/features/notes/types'
import { useUiStore } from '@/stores/ui-store'
import type { NewTaskInput } from '../hooks/useTasks'
import type { TaskPatch, UpdateTaskVars } from '../query'
import type { Task, TaskColumn } from '../types'
import CalendarView from './CalendarView'
import TaskDetail from './TaskDetail'

interface CalendarScreenProps {
  tasks: Task[]
  columns: TaskColumn[]
  notes: Note[]
  onCreate: (input: NewTaskInput) => void
  onUpdate: (vars: UpdateTaskVars, origin?: { x: number; y: number }) => void
  onDelete: (id: string) => void
  onOpenNote: (noteId: string) => void
}

/** Tela própria do calendário (separada da tela de tarefas). */
export default function CalendarScreen({
  tasks,
  columns,
  notes,
  onCreate,
  onUpdate,
  onDelete,
  onOpenNote,
}: CalendarScreenProps) {
  const openTaskId = useUiStore((s) => s.openTaskId)
  const setOpenTaskId = useUiStore((s) => s.setOpenTaskId)
  const openTask = openTaskId ? (tasks.find((t) => t.id === openTaskId) ?? null) : null

  const toggleDone = useCallback(
    (task: Task, origin?: { x: number; y: number }) =>
      onUpdate({ id: task.id, status: task.status === 'done' ? 'todo' : 'done' }, origin),
    [onUpdate]
  )

  return (
    <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
      <CalendarView tasks={tasks} onCreate={onCreate} onOpen={setOpenTaskId} onToggleDone={toggleDone} />
      <TaskDetail
        task={openTask}
        columns={columns}
        notes={notes}
        onClose={() => setOpenTaskId(null)}
        onUpdate={(id: string, patch: TaskPatch, origin) => onUpdate({ id, ...patch }, origin)}
        onDelete={onDelete}
        onOpenNote={(noteId) => {
          setOpenTaskId(null)
          onOpenNote(noteId)
        }}
      />
    </div>
  )
}
