'use client'

import { LayoutTemplate } from 'lucide-react'

import { MenuItem } from '@/components/ui/menu'
import { useRequirePro } from '@/features/pro/plan-context'
import type { Task } from '@/features/tasks/types'
import { useUserTemplates } from '../hooks'

/** "Salvar como modelo" no botão direito da tarefa (Pro). */
export function SaveTaskAsTemplateItem({ task }: { task: Task }) {
  const requirePro = useRequirePro()
  const { save } = useUserTemplates()
  return (
    <MenuItem
      onClick={() => {
        if (!requirePro('Salvar como modelo')) return
        void save({
          kind: 'task',
          name: task.title.slice(0, 80),
          content: {
            title: task.title.slice(0, 200),
            description: task.description || undefined,
            priority: task.priority,
            checklist: task.checklist.map((i) => i.text.trim()).filter(Boolean).slice(0, 50),
          },
        })
      }}
    >
      <LayoutTemplate />
      Salvar como modelo
    </MenuItem>
  )
}
