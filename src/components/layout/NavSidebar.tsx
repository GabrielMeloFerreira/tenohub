'use client'

import { useSyncExternalStore } from 'react'
import {
  Calendar,
  CheckSquare,
  LogOut,
  NotebookText,
  Plus,
  Search,
  Settings,
  Star,
  Trash2,
} from 'lucide-react'

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar'
import { useSignOut } from '@/features/auth/hooks/useSignOut'
import type { ListFilter, View } from '@/stores/ui-store'
import UserAvatar from './UserAvatar'

const noopSubscribe = () => () => {}
const detectMac = () => /Mac|iPhone|iPad/.test(navigator.platform)

/** true no macOS/iOS (para mostrar ⌘ em vez de Ctrl). No SSR, false. */
export function useIsMac() {
  return useSyncExternalStore(noopSubscribe, detectMac, () => false)
}

interface NavSidebarProps {
  view: View
  listFilter: ListFilter
  user: { name: string; email: string; avatarUrl: string | null }
  counts: { all: number; favorites: number; openTasks: number }
  folders: React.ReactNode
  tags: React.ReactNode
  onChangeView: (view: View) => void
  onChangeFilter: (filter: ListFilter) => void
  onCreateNote: () => void
}

export default function NavSidebar({
  view,
  listFilter,
  user,
  counts,
  folders,
  tags,
  onChangeView,
  onChangeFilter,
  onCreateNote,
}: NavSidebarProps) {
  const { isMobile, setOpenMobile } = useSidebar()
  const { signOut, pending: signingOut } = useSignOut()
  const mac = useIsMac()

  // No celular a barra é uma gaveta: fecha ao navegar.
  const go = (fn: () => void) => () => {
    fn()
    if (isMobile) setOpenMobile(false)
  }

  const notesActive = (kind: ListFilter['kind']) => view === 'notes' && listFilter.kind === kind

  return (
    <Sidebar
      collapsible={isMobile ? 'offcanvas' : 'none'}
      className="h-svh shrink-0 border-r border-border"
    >
      <SidebarHeader className="p-3">
        <div className="flex items-center gap-2">
          <UserAvatar name={user.name} avatarUrl={user.avatarUrl} />
          <div className="flex min-w-0 flex-col text-sm">
            <span className="truncate font-medium text-foreground">{user.name}</span>
            <span className="truncate text-xs text-muted-foreground">{user.email}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={go(() => onChangeView('search'))}
          className="mt-3 inline-flex w-full items-center gap-2 rounded-md border border-border bg-background px-2.5 py-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <Search size={15} />
          <span className="flex-1 text-left">Buscar em tudo…</span>
          <kbd className="hidden rounded border border-border px-1 font-sans text-[10px] md:inline">
            {mac ? '⌘' : 'Ctrl'} K
          </kbd>
        </button>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton onClick={go(onCreateNote)}>
                  <Plus />
                  <span>Nova nota</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton
                  isActive={notesActive('all')}
                  onClick={go(() => onChangeFilter({ kind: 'all' }))}
                >
                  <NotebookText />
                  <span>Todas as notas</span>
                </SidebarMenuButton>
                <SidebarMenuBadge>{counts.all}</SidebarMenuBadge>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton
                  isActive={notesActive('favorites')}
                  onClick={go(() => onChangeFilter({ kind: 'favorites' }))}
                >
                  <Star />
                  <span>Favoritas</span>
                </SidebarMenuButton>
                {counts.favorites > 0 && <SidebarMenuBadge>{counts.favorites}</SidebarMenuBadge>}
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton
                  isActive={view === 'tasks'}
                  onClick={go(() => onChangeView('tasks'))}
                >
                  <CheckSquare />
                  <span>Tarefas</span>
                </SidebarMenuButton>
                {counts.openTasks > 0 && <SidebarMenuBadge>{counts.openTasks}</SidebarMenuBadge>}
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton
                  isActive={view === 'calendar'}
                  onClick={go(() => onChangeView('calendar'))}
                >
                  <Calendar />
                  <span>Calendário</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupContent>{folders}</SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupContent>{tags}</SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton isActive={view === 'trash'} onClick={go(() => onChangeView('trash'))}>
              <Trash2 />
              <span>Lixeira</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              isActive={view === 'settings'}
              onClick={go(() => onChangeView('settings'))}
            >
              <Settings />
              <span>Configurações</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={() => void signOut()} disabled={signingOut}>
              <LogOut />
              <span>{signingOut ? 'Saindo…' : 'Sair'}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  )
}
