import { create } from 'zustand'

export type View = 'notes' | 'search' | 'trash' | 'tasks' | 'calendar' | 'settings'

/** Qual recorte de notas a lista mostra na tela de notas. */
export type ListFilter =
  | { kind: 'all' }
  | { kind: 'favorites' }
  | { kind: 'folder'; id: string }
  | { kind: 'tag'; id: string }

type UiState = {
  view: View
  listFilter: ListFilter
  selectedNoteId: string | null
  /** Modo foco: esconde as barras laterais e deixa só o editor. */
  focusMode: boolean
  searchQuery: string
  /** Nota recém-criada: o editor põe o cursor no título ao abri-la. */
  focusRequest: string | null
  setView: (view: View) => void
  setListFilter: (filter: ListFilter) => void
  selectNote: (id: string | null) => void
  setFocusMode: (on: boolean) => void
  setSearchQuery: (query: string) => void
  requestFocus: (noteId: string | null) => void
  reset: () => void
}

const initial = {
  view: 'notes' as View,
  listFilter: { kind: 'all' } as ListFilter,
  selectedNoteId: null,
  focusMode: false,
  searchQuery: '',
  focusRequest: null as string | null,
}

export const useUiStore = create<UiState>((set) => ({
  ...initial,
  setView: (view) => set({ view }),
  setListFilter: (listFilter) => set({ listFilter, view: 'notes' }),
  selectNote: (selectedNoteId) => set({ selectedNoteId }),
  setFocusMode: (focusMode) => set({ focusMode }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  requestFocus: (focusRequest) => set({ focusRequest }),
  reset: () => set(initial),
}))
