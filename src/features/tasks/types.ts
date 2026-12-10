import type { tasks } from '@/server/db/schema'

export type Task = typeof tasks.$inferSelect
export type TaskStatus = Task['status']
