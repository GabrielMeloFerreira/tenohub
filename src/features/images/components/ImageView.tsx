'use client'

import { useRef, useState, useSyncExternalStore } from 'react'
import { NodeViewWrapper, type NodeViewProps } from '@tiptap/react'
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Columns2,
  ExternalLink,
  EyeOff,
  MoreHorizontal,
  Trash2,
} from 'lucide-react'

import { wrapInColumns } from '@/features/notes/extensions/columns'
import { cn } from '@/lib/utils'
import { imageIdFromSrc } from '../constants'
import { localPreview, subscribeUploads, uploadStatus } from '../upload'

export type ImageAlign = 'left' | 'center' | 'right'

const STATUS_TEXT = {
  uploading: 'Enviando…',
  waiting: 'Envio pendente — tentando de novo',
  failed: 'Não foi possível enviar',
} as const

/** Tamanhos prontos, em % da largura do texto (null = tamanho natural, até a largura toda). */
const SIZES: { label: string; title: string; width: number | null }[] = [
  { label: 'P', title: 'Pequena', width: 33 },
  { label: 'M', title: 'Média', width: 50 },
  { label: 'G', title: 'Grande', width: 75 },
  { label: '100%', title: 'Largura toda', width: null },
]

const ALIGNS: { value: ImageAlign; title: string; icon: typeof AlignLeft }[] = [
  { value: 'left', title: 'No canto esquerdo', icon: AlignLeft },
  { value: 'center', title: 'No meio', icon: AlignCenter },
  { value: 'right', title: 'No canto direito', icon: AlignRight },
]

const MIN_WIDTH = 15

/**
 * Imagem da nota no editor. Selecionada, mostra a barra de opções: posição, tamanho
 * (também arrastando a borda), spoiler e o menu ⋯. Enquanto envia, mostra a prévia
 * local e o andamento.
 */
export default function ImageView({ node, selected, updateAttributes, deleteNode, editor, getPos }: NodeViewProps) {
  const src = node.attrs.src as string
  const id = imageIdFromSrc(src)
  const status = useSyncExternalStore(
    subscribeUploads,
    () => (id ? uploadStatus(id) : undefined),
    () => undefined
  )
  const preview = id ? localPreview(id) : undefined
  const align = (node.attrs.align as ImageAlign) ?? 'center'
  const width = node.attrs.width as number | null
  const spoiler = Boolean(node.attrs.spoiler)
  const editable = editor.isEditable

  const [revealed, setRevealed] = useState(false)
  const [broken, setBroken] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [dragWidth, setDragWidth] = useState<number | null>(null)
  const frame = useRef<HTMLDivElement>(null)

  // Ajuste durante o render (sem efeito): virou spoiler de novo → esconde; perdeu a
  // seleção → fecha o menu ⋯.
  const [prev, setPrev] = useState({ spoiler, selected })
  if (prev.spoiler !== spoiler || prev.selected !== selected) {
    setPrev({ spoiler, selected })
    if (spoiler && !prev.spoiler) setRevealed(false)
    if (!selected) setMenuOpen(false)
  }

  const inColumn = (() => {
    const pos = typeof getPos === 'function' ? getPos() : undefined
    return pos !== undefined && editor.state.doc.resolve(pos).depth > 0
  })()

  /** Arrastar a borda: a partir do centro cresce dos dois lados (conta em dobro). */
  function startResize(e: React.PointerEvent, side: 'left' | 'right') {
    e.preventDefault()
    e.stopPropagation()
    const box = frame.current
    const container = box?.parentElement
    if (!box || !container) return
    const startX = e.clientX
    const startPx = box.getBoundingClientRect().width
    const total = container.getBoundingClientRect().width
    const factor = align === 'center' ? 2 : 1
    const sign = side === 'right' ? 1 : -1
    let current = Math.round((startPx / total) * 100)

    const move = (ev: PointerEvent) => {
      const px = startPx + sign * (ev.clientX - startX) * factor
      current = Math.round(Math.min(100, Math.max(MIN_WIDTH, (px / total) * 100)))
      setDragWidth(current)
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      setDragWidth(null)
      updateAttributes({ width: current >= 100 ? null : current })
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  const shownWidth = dragWidth ?? width
  const hidden = spoiler && !revealed

  return (
    <NodeViewWrapper
      as="figure"
      className="note-image"
      data-align={align}
      data-selected={(editable && selected) || undefined}
      data-status={status}
      data-broken={broken || undefined}
      data-spoiler={hidden || undefined}
    >
      <div
        ref={frame}
        className="note-image-frame"
        style={shownWidth ? { width: `${shownWidth}%` } : undefined}
      >
        {/* <img> puro: o src é um blob local ou um redirecionamento autenticado (next/image não serve). */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={preview ?? src}
          alt={(node.attrs.alt as string | null) ?? ''}
          draggable={false}
          data-drag-handle=""
          decoding="async"
          onLoad={() => setBroken(false)}
          onError={() => setBroken(true)}
        />

        {hidden && (
          <button type="button" className="note-image-spoiler" onClick={() => setRevealed(true)}>
            <EyeOff size={16} />
            Spoiler · clique para ver
          </button>
        )}
        {status && (
          <span className="note-image-status" aria-live="polite">
            {STATUS_TEXT[status]}
          </span>
        )}

        {editable && selected && (
          <>
            <span
              className="note-image-handle"
              data-side="left"
              onPointerDown={(e) => startResize(e, 'left')}
              aria-hidden="true"
            />
            <span
              className="note-image-handle"
              data-side="right"
              onPointerDown={(e) => startResize(e, 'right')}
              aria-hidden="true"
            />
            {dragWidth !== null && <span className="note-image-size">{dragWidth}%</span>}

            <div
              role="toolbar"
              aria-label="Opções da imagem"
              contentEditable={false}
              className={cn(
                'note-image-toolbar absolute -top-11 z-20 flex items-center gap-0.5 rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-lg',
                align === 'left' ? 'left-0' : align === 'right' ? 'right-0' : 'left-1/2 -translate-x-1/2'
              )}
            >
              {ALIGNS.map(({ value, title, icon: Icon }) => (
                <ToolButton key={value} title={title} active={align === value} onClick={() => updateAttributes({ align: value })}>
                  <Icon size={15} />
                </ToolButton>
              ))}
              <Divider />
              {SIZES.map(({ label, title, width: w }) => (
                <ToolButton key={label} title={title} active={width === w} onClick={() => updateAttributes({ width: w })}>
                  <span className="px-0.5 text-xs font-semibold">{label}</span>
                </ToolButton>
              ))}
              <Divider />
              <ToolButton
                title={spoiler ? 'Tirar do spoiler' : 'Spoiler (borrada até clicar)'}
                active={spoiler}
                onClick={() => updateAttributes({ spoiler: !spoiler })}
              >
                <EyeOff size={15} />
              </ToolButton>
              {!inColumn && (
                <ToolButton
                  title="Texto ao lado (colunas)"
                  onClick={() => {
                    const pos = typeof getPos === 'function' ? getPos() : undefined
                    if (pos !== undefined) wrapInColumns(editor, pos)
                  }}
                >
                  <Columns2 size={15} />
                </ToolButton>
              )}
              <div className="relative">
                <ToolButton title="Mais opções" active={menuOpen} onClick={() => setMenuOpen((o) => !o)}>
                  <MoreHorizontal size={15} />
                </ToolButton>
                {menuOpen && (
                  <div
                    role="menu"
                    className="absolute top-full right-0 z-30 mt-1 flex min-w-44 flex-col rounded-lg border border-border bg-popover p-1 text-sm shadow-lg"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      className="flex items-center gap-2 rounded px-2 py-1.5 text-left hover:bg-muted"
                      onClick={() => window.open(src, '_blank', 'noopener')}
                    >
                      <ExternalLink size={14} className="text-muted-foreground" />
                      Abrir em tamanho real
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className="flex items-center gap-2 rounded px-2 py-1.5 text-left text-destructive hover:bg-destructive/10"
                      onClick={() => deleteNode()}
                    >
                      <Trash2 size={14} />
                      Excluir imagem
                    </button>
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </NodeViewWrapper>
  )
}

function ToolButton({
  title,
  active = false,
  onClick,
  children,
}: {
  title: string
  active?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'inline-flex h-7 min-w-7 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground',
        active && 'bg-primary/15 text-primary hover:bg-primary/20 hover:text-primary'
      )}
    >
      {children}
    </button>
  )
}

function Divider() {
  return <span aria-hidden="true" className="mx-0.5 h-5 w-px bg-border" />
}
