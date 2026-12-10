'use client'

import { useState } from 'react'
import { Plus } from 'lucide-react'

import { fromDateInputValue, toDateInputValue } from '../dates'

interface NewTaskFormProps {
  onCreate: (title: string, dueAt: Date | null) => void
  /** Prazo pré-preenchido (ex.: dia selecionado no calendário). */
  defaultDue?: Date | null
  autoFocus?: boolean
}

export default function NewTaskForm({ onCreate, defaultDue = null, autoFocus }: NewTaskFormProps) {
  const [title, setTitle] = useState('')
  const [due, setDue] = useState(toDateInputValue(defaultDue))
  const [prevDefault, setPrevDefault] = useState(defaultDue)

  // Acompanha o dia escolhido fora do formulário (calendário).
  if (prevDefault !== defaultDue) {
    setPrevDefault(defaultDue)
    setDue(toDateInputValue(defaultDue))
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    onCreate(title, fromDateInputValue(due))
    setTitle('')
  }

  return (
    <form onSubmit={submit} className="@container">
      <div className="flex flex-wrap items-center gap-2">
        <input
          autoFocus={autoFocus}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Nova tarefa"
          aria-label="Nova tarefa"
          maxLength={500}
          className="min-w-0 flex-1 basis-full rounded-md border border-border bg-background px-3 py-1.5 text-sm text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-ring @lg:basis-0"
        />
        <input
          type="date"
          value={due}
          onChange={(e) => setDue(e.target.value)}
          aria-label="Prazo da nova tarefa"
          className="min-w-0 flex-1 rounded-md border border-border bg-background px-2 py-1.5 text-sm text-muted-foreground outline-none focus-visible:border-ring [color-scheme:light] @lg:flex-none dark:[color-scheme:dark]"
        />
        <button
          type="submit"
          disabled={!title.trim()}
          className="inline-flex items-center gap-1 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
        >
          <Plus size={14} />
          Adicionar
        </button>
      </div>
    </form>
  )
}
