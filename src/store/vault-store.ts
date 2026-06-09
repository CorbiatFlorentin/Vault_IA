import { create } from 'zustand'
import { api } from '../api'
import { FileNode, Message, SearchResult, Settings } from '../types'

let msgId = 0
const uid = () => `m${++msgId}-${Date.now()}`

interface OpenFile { path: string; type: string; content: string }

interface VaultState {
  fileTree: FileNode[]
  openFile: OpenFile | null
  isEditing: boolean
  editContent: string

  messages: Message[]
  isAiLoading: boolean

  searchQuery: string
  searchResults: SearchResult[]
  isSearchOpen: boolean

  settings: Settings | null
  isSettingsOpen: boolean
  isAiPanelOpen: boolean

  loadTree: () => Promise<void>
  selectFile: (path: string) => Promise<void>
  startEdit: () => void
  cancelEdit: () => void
  setEditContent: (c: string) => void
  saveEdit: () => Promise<void>
  newNote: (folder: string, title: string) => Promise<void>
  removeFile: (path: string) => Promise<void>

  sendMessage: (text: string) => Promise<void>
  clearChat: () => void

  doSearch: (q: string) => Promise<void>
  openSearch: () => void
  closeSearch: () => void

  loadSettings: () => Promise<void>
  saveSetting: (key: string, value: unknown) => Promise<void>
  setSettingsOpen: (v: boolean) => void
  setAiPanelOpen: (v: boolean) => void
}

export const useVaultStore = create<VaultState>((set, get) => ({
  fileTree: [], openFile: null, isEditing: false, editContent: '',
  messages: [], isAiLoading: false,
  searchQuery: '', searchResults: [], isSearchOpen: false,
  settings: null, isSettingsOpen: false, isAiPanelOpen: true,

  loadTree: async () => set({ fileTree: await api.vault.getTree() }),

  selectFile: async (path) => {
    const result = await api.vault.getFile(path)
    set({ openFile: { path, ...result }, isEditing: false, editContent: result.content })
  },

  startEdit: () => { const { openFile } = get(); if (openFile) set({ isEditing: true, editContent: openFile.content }) },
  cancelEdit: () => { const { openFile } = get(); set({ isEditing: false, editContent: openFile?.content ?? '' }) },
  setEditContent: (c) => set({ editContent: c }),

  saveEdit: async () => {
    const { openFile, editContent } = get()
    if (!openFile) return
    await api.vault.saveFile(openFile.path, editContent)
    set(s => ({ openFile: s.openFile ? { ...s.openFile, content: editContent } : null, isEditing: false }))
    await get().loadTree()
  },

  newNote: async (folder, title) => {
    const { path: rel } = await api.vault.createNote(folder, title)
    await get().loadTree()
    await get().selectFile(rel)
    set({ isEditing: true })
  },

  removeFile: async (path) => {
    await api.vault.deleteFile(path)
    set(s => ({ openFile: s.openFile?.path === path ? null : s.openFile }))
    await get().loadTree()
  },

  sendMessage: async (text) => {
    const { messages } = get()
    const userMsg: Message = { id: uid(), role: 'user', content: text }
    const asstId = uid()
    set({ messages: [...messages, userMsg, { id: asstId, role: 'assistant', content: '', isStreaming: true }], isAiLoading: true })

    const history = [...messages, userMsg].map(m => ({ role: m.role, content: m.content }))

    for await (const event of api.ai.chat(history)) {
      if (event.type === 'chunk') {
        set(s => ({ messages: s.messages.map(m => m.id === asstId ? { ...m, content: m.content + event.data } : m) }))
      } else if (event.type === 'sources') {
        set(s => ({ messages: s.messages.map(m => m.id === asstId ? { ...m, sources: event.data } : m) }))
      } else if (event.type === 'done') {
        set(s => ({ messages: s.messages.map(m => m.id === asstId ? { ...m, isStreaming: false } : m), isAiLoading: false }))
      } else if (event.type === 'error') {
        set(s => ({ messages: s.messages.map(m => m.id === asstId ? { ...m, content: event.data, isStreaming: false } : m), isAiLoading: false }))
      }
    }
  },

  clearChat: () => set({ messages: [] }),

  doSearch: async (q) => {
    set({ searchQuery: q })
    if (!q.trim()) { set({ searchResults: [] }); return }
    set({ searchResults: await api.search.query(q) })
  },

  openSearch: () => set({ isSearchOpen: true }),
  closeSearch: () => set({ isSearchOpen: false, searchQuery: '', searchResults: [] }),

  loadSettings: async () => set({ settings: await api.settings.get() }),
  saveSetting: async (key, value) => { await api.settings.set(key, value); await get().loadSettings() },
  setSettingsOpen: (v) => set({ isSettingsOpen: v }),
  setAiPanelOpen: (v) => set({ isAiPanelOpen: v }),
}))
