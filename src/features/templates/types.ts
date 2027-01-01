import type { JSONContent } from '@tiptap/react'

import type { TaskTemplateContent } from './catalog'

export type UserTemplate =
  | { id: string; kind: 'note'; name: string; content: JSONContent; createdAt: Date }
  | { id: string; kind: 'task'; name: string; content: TaskTemplateContent; createdAt: Date }
