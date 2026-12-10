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

/*
 * Preferências de layout das notas, por aparelho (localStorage): o que é confortável
 * num monitor grande não é no notebook.
 */
const NOTE_LIST_KEY = 'tenohub-note-list-collapsed'
const NOTE_WIDTH_KEY = 'tenohub-note-width'

/** Largura do texto da nota: coluna centralizada (padrão) ou a tela toda. */
export type NoteWidth = 'centered' | 'full'

export function readStoredNoteLayout(): { noteListCollapsed: boolean; noteWidth: NoteWidth } {
  try {
    return {
      noteListCollapsed: localStorage.getItem(NOTE_LIST_KEY) === '1',
      noteWidth: localStorage.getItem(NOTE_WIDTH_KEY) === 'full' ? 'full' : 'centered',
    }
  } catch {
    return { noteListCollapsed: false, noteWidth: 'centered' }
  }
}

function store(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // sem storage: vale só nesta sessão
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
  /** Lista de notas recolhida (desktop), para o editor ocupar a tela. */
  noteListCollapsed: boolean
  noteWidth: NoteWidth
  setView: (view: View) => void
  setTaskView: (taskView: TaskView) => void
  setListFilter: (filter: ListFilter) => void
  selectNote: (id: string | null) => void
  setFocusMode: (on: boolean) => void
  setSearchQuery: (query: string) => void
  requestFocus: (noteId: string | null) => void
  setOpenTaskId: (id: string | null) => void
  setPaletteOpen: (open: boolean) => void
  setNoteListCollapsed: (collapsed: boolean) => void
  setNoteWidth: (width: NoteWidth) => void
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
  noteListCollapsed: false,
  noteWidth: 'centered' as NoteWidth,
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
  // Escolher uma pasta/tag/filtro é querer ver a lista: reabre se estiver recolhida.
  setListFilter: (listFilter) => {
    store(NOTE_LIST_KEY, '0')
    set({ listFilter, view: 'notes', noteListCollapsed: false })
  },
  selectNote: (selectedNoteId) => set({ selectedNoteId }),
  setFocusMode: (focusMode) => set({ focusMode }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  requestFocus: (focusRequest) => set({ focusRequest }),
  setOpenTaskId: (openTaskId) => set({ openTaskId }),
  setPaletteOpen: (paletteOpen) => set({ paletteOpen }),
  setNoteListCollapsed: (noteListCollapsed) => {
    store(NOTE_LIST_KEY, noteListCollapsed ? '1' : '0')
    set({ noteListCollapsed })
  },
  setNoteWidth: (noteWidth) => {
    store(NOTE_WIDTH_KEY, noteWidth)
    set({ noteWidth })
  },
  reset: () => set(initial),
}))
