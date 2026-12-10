import { create } from 'zustand'

export type View = 'notes' | 'search' | 'trash' | 'tasks' | 'calendar' | 'settings' | 'pro'

/** Como a tela de tarefas mostra as tarefas. Lembrada entre visitas (localStorage). */
export type TaskView = 'list' | 'board' | 'timeline'
const TASK_VIEW_KEY = 'tenohub-task-view'
const TASK_VIEWS: TaskView[] = ['list', 'board', 'timeline']

export function readStoredTaskView(): TaskView | null {
  try {
    const value = localStorage.getItem(TASK_VIEW_KEY) as TaskView | null
    return value && TASK_VIEWS.includes(value) ? value : null
  } catch {
    return null
  }
}

/** Qual recorte de notas a lista mostra na tela de notas. */
export type ListFilter =
  | { kind: 'all' }
  | { kind: 'favorites' }
  | { kind: 'folder'; id: string }
  | { kind: 'tag'; id: string }

type UiState = {
  view: View
  taskView: TaskView
  listFilter: ListFilter
  selectedNoteId: string | null
  /** Modo foco: esconde as barras laterais e deixa só o editor. */
  focusMode: boolean
  searchQuery: string
  /** Nota recém-criada: o editor põe o cursor no título ao abri-la. */
  focusRequest: string | null
  /** Tarefa aberta no painel de detalhes (tarefas e calendário). */
  openTaskId: string | null
  /** Paleta de comandos (Ctrl/⌘ K). */
  paletteOpen: boolean
  setView: (view: View) => void
  setTaskView: (taskView: TaskView) => void
  setListFilter: (filter: ListFilter) => void
  selectNote: (id: string | null) => void
  setFocusMode: (on: boolean) => void
  setSearchQuery: (query: string) => void
  requestFocus: (noteId: string | null) => void
  setOpenTaskId: (id: string | null) => void
  setPaletteOpen: (open: boolean) => void
  reset: () => void
}

const initial = {
  view: 'notes' as View,
  taskView: 'list' as TaskView,
  listFilter: { kind: 'all' } as ListFilter,
  selectedNoteId: null,
  focusMode: false,
  searchQuery: '',
  focusRequest: null as string | null,
  openTaskId: null as string | null,
  paletteOpen: false,
}

export const useUiStore = create<UiState>((set) => ({
  ...initial,
  setView: (view) => set({ view }),
  setTaskView: (taskView) => {
    try {
      localStorage.setItem(TASK_VIEW_KEY, taskView)
    } catch {
      // sem storage: vale só nesta sessão
    }
    set({ taskView })
  },
  setListFilter: (listFilter) => set({ listFilter, view: 'notes' }),
  selectNote: (selectedNoteId) => set({ selectedNoteId }),
  setFocusMode: (focusMode) => set({ focusMode }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  requestFocus: (focusRequest) => set({ focusRequest }),
  setOpenTaskId: (openTaskId) => set({ openTaskId }),
  setPaletteOpen: (paletteOpen) => set({ paletteOpen }),
  reset: () => set(initial),
}))
