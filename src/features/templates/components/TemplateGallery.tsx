'use client'

import { LayoutTemplate, Lock, X } from 'lucide-react'
import type { JSONContent } from '@tiptap/react'

import AppDialog from '@/components/ui/app-dialog'
import ProBadge from '@/features/appearance/components/ProBadge'
import { usePlan, useRequirePro } from '@/features/pro/plan-context'
import { cn } from '@/lib/utils'
import { NOTE_TEMPLATES, TASK_TEMPLATES, type TaskTemplateContent, type TemplateTier } from '../catalog'
import { useUserTemplates } from '../hooks'

export type TemplateKind = 'note' | 'task'

/**
 * Galeria de modelos: prontos (alguns grátis, o resto Pro) e os seus ("Salvar como
 * modelo"). Escolher um cria a nota ou a tarefa na hora.
 */
export default function TemplateGallery({
  kind,
  onKindChange,
  onClose,
  onUseNote,
  onUseTask,
}: {
  kind: TemplateKind | null
  onKindChange: (kind: TemplateKind) => void
  onClose: () => void
  onUseNote: (content: JSONContent) => void
  onUseTask: (content: TaskTemplateContent) => void
}) {
  const { isPro } = usePlan()
  const requirePro = useRequirePro()
  const { templates: mine, remove } = useUserTemplates()
  const open = kind !== null
  const current = kind ?? 'note'
  const own = mine.filter((t) => t.kind === current)

  function pick(tier: TemplateTier, apply: () => void) {
    if (tier === 'pro' && !requirePro('Este modelo')) return
    apply()
    onClose()
  }

  const builtIns =
    current === 'note'
      ? NOTE_TEMPLATES.map((t) => ({ ...t, apply: () => onUseNote(t.build(new Date())) }))
      : TASK_TEMPLATES.map((t) => ({ ...t, apply: () => onUseTask(t.content) }))

  return (
    <AppDialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      size="xl"
      title={
        <span className="flex items-center gap-2">
          <LayoutTemplate size={16} className="text-primary" /> Modelos
        </span>
      }
      description="Comece com uma estrutura pronta. Dá para salvar os seus também."
    >
      <div className="flex flex-col gap-5 p-5">
        <div role="tablist" aria-label="Tipo de modelo" className="flex self-start rounded-lg bg-muted p-0.5 text-sm">
          {(['note', 'task'] as const).map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={current === k}
              onClick={() => onKindChange(k)}
              className={cn(
                'rounded-md px-3 py-1 font-medium text-muted-foreground',
                current === k && 'bg-background text-foreground shadow-sm'
              )}
            >
              {k === 'note' ? 'Notas' : 'Tarefas'}
            </button>
          ))}
        </div>

        {(own.length > 0 || isPro) && (
          <section>
            <h3 className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Seus modelos</h3>
            {own.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                {current === 'note'
                  ? 'Para criar um, abra uma nota e use ⋯ › Salvar como modelo.'
                  : 'Para criar um, clique com o botão direito numa tarefa › Salvar como modelo.'}
              </p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {own.map((t) => (
                  <div key={t.id} className="group relative">
                    <Card
                      emoji={t.kind === 'note' ? '🗒️' : '✅'}
                      name={t.name}
                      description={t.kind === 'task' ? `${t.content.checklist.length} itens no checklist` : 'Seu modelo'}
                      locked={!isPro}
                      onClick={() =>
                        pick('pro', () => (t.kind === 'note' ? onUseNote(t.content) : onUseTask(t.content)))
                      }
                    />
                    <button
                      type="button"
                      aria-label={`Apagar o modelo ${t.name}`}
                      onClick={() => void remove(t.id)}
                      className="absolute top-2 right-2 rounded p-1 text-muted-foreground opacity-0 group-hover:opacity-100 hover:bg-muted hover:text-foreground focus-visible:opacity-100"
                    >
                      <X size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        <section>
          <h3 className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Prontos</h3>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {builtIns.map((t) => (
              <Card
                key={t.id}
                emoji={t.emoji}
                name={t.name}
                description={t.description}
                locked={t.tier === 'pro' && !isPro}
                onClick={() => pick(t.tier, t.apply)}
              />
            ))}
          </div>
        </section>
      </div>
    </AppDialog>
  )
}

function Card({
  emoji,
  name,
  description,
  locked,
  onClick,
}: {
  emoji: string
  name: string
  description: string
  locked: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-full w-full items-start gap-3 rounded-xl border border-border bg-card p-3 text-left transition-[border-color,translate] hover:-translate-y-px hover:border-primary/50"
    >
      <span className="text-2xl leading-none" aria-hidden>
        {emoji}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-sm font-medium text-foreground">
          <span className="truncate">{name}</span>
          {locked && (
            <>
              <Lock size={11} className="shrink-0 text-muted-foreground" />
              <ProBadge className="shrink-0" />
            </>
          )}
        </span>
        <span className="mt-0.5 line-clamp-2 block text-xs text-muted-foreground">{description}</span>
      </span>
    </button>
  )
}
