'use client'

import {
  ArrowLeft,
  Bell,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  MoveHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  Pin,
  PinOff,
  Share2,
  Star,
  Trash2,
} from 'lucide-react'

import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from '@/components/ui/menu'
import FolderPicker from '@/features/folders/components/FolderPicker'
import type { FolderWithCount } from '@/features/folders/types'
import { cn } from '@/lib/utils'
import type { NoteWidth } from '@/stores/ui-store'
import { getStatelessButtonClass } from '../styles'

interface NoteTopBarProps {
  title: string
  folders: FolderWithCount[]
  folderId: string | null
  isFavorite: boolean
  isPinned: boolean
  focusMode: boolean
  /** Lista de notas recolhida. Sem `onToggleList` (celular, modo foco), não há botão. */
  listCollapsed?: boolean
  onToggleList?: () => void
  noteWidth: NoteWidth
  onToggleWidth: () => void
  onMove: (folderId: string | null) => void
  onToggleFavorite: () => void
  onTogglePinned: () => void
  onTrash: () => void
  onToggleFocusMode: () => void
  onBack?: () => void
}

export default function NoteTopBar({
  title,
  folders,
  folderId,
  isFavorite,
  isPinned,
  focusMode,
  listCollapsed = false,
  onToggleList,
  noteWidth,
  onToggleWidth,
  onMove,
  onToggleFavorite,
  onTogglePinned,
  onTrash,
  onToggleFocusMode,
  onBack,
}: NoteTopBarProps) {
  const displayTitle = title.trim() || 'Sem título'

  return (
    <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-3 py-2">
      <nav
        aria-label="Local da nota"
        className="flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground"
      >
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Voltar para a lista"
            className={cn(getStatelessButtonClass(), 'md:hidden')}
          >
            <ArrowLeft size={16} />
          </button>
        )}
        {onToggleList && (
          <button
            type="button"
            onClick={onToggleList}
            title={listCollapsed ? 'Mostrar a lista de notas (Ctrl/⌘ \\)' : 'Recolher a lista de notas (Ctrl/⌘ \\)'}
            aria-label={listCollapsed ? 'Mostrar a lista de notas' : 'Recolher a lista de notas'}
            aria-pressed={listCollapsed}
            className={cn(getStatelessButtonClass(), 'hidden md:inline-flex')}
          >
            {listCollapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
          </button>
        )}
        <FolderPicker folders={folders} value={folderId} onChange={onMove} variant="breadcrumb" />
        <span aria-hidden="true" className="shrink-0 text-muted-foreground/60">
          ›
        </span>
        <span className="truncate font-medium text-foreground" title={displayTitle}>
          {displayTitle}
        </span>
      </nav>

      <div className="flex shrink-0 items-center gap-0.5">
        <button
          type="button"
          title="Lembretes (em breve)"
          aria-label="Lembretes (em breve)"
          disabled
          className={cn(getStatelessButtonClass(), 'hidden sm:inline-flex')}
        >
          <Bell size={16} />
        </button>
        <button
          type="button"
          title={isFavorite ? 'Remover dos favoritos' : 'Favoritar'}
          aria-label={isFavorite ? 'Remover dos favoritos' : 'Favoritar'}
          aria-pressed={isFavorite}
          onClick={onToggleFavorite}
          className={cn(
            getStatelessButtonClass(),
            isFavorite && 'text-amber-400 hover:text-amber-300'
          )}
        >
          <Star size={16} className={isFavorite ? 'fill-current' : undefined} />
        </button>

        <Menu>
          <MenuTrigger
            title="Mais opções"
            aria-label="Mais opções"
            className={getStatelessButtonClass()}
          >
            <MoreHorizontal size={16} />
          </MenuTrigger>
          <MenuContent>
            <MenuItem onClick={onTogglePinned}>
              {isPinned ? <PinOff /> : <Pin />}
              {isPinned ? 'Desafixar do topo' : 'Fixar no topo'}
            </MenuItem>
            <MenuItem onClick={onToggleWidth} className="hidden md:flex">
              <MoveHorizontal />
              {noteWidth === 'full' ? 'Texto centralizado' : 'Texto em largura total'}
            </MenuItem>
            <MenuItem onClick={onToggleFocusMode}>
              {focusMode ? <Minimize2 /> : <Maximize2 />}
              {focusMode ? 'Sair do modo foco' : 'Modo foco'}
            </MenuItem>
            <MenuSeparator />
            <MenuItem destructive onClick={onTrash}>
              <Trash2 />
              Mover para a lixeira
            </MenuItem>
          </MenuContent>
        </Menu>

        <button
          type="button"
          title="Compartilhar (em breve)"
          disabled
          className={cn(
            'ml-1 hidden items-center gap-1.5 rounded-md border border-border px-2.5 py-1 sm:inline-flex',
            'text-xs font-medium text-muted-foreground',
            'opacity-60'
          )}
        >
          <Share2 size={13} />
          Compartilhar
        </button>
      </div>
    </header>
  )
}
