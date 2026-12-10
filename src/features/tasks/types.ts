import type { tasks, taskColumns } from '@/server/db/schema'

export type Task = typeof tasks.$inferSelect
export type TaskStatus = Task['status']
export type TaskColumn = typeof taskColumns.$inferSelect
export type { ChecklistItem } from '@/server/db/schema'
