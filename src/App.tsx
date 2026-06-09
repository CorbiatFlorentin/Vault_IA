import { useEffect } from 'react'
import { Search, Settings } from 'lucide-react'
import { useVaultStore } from './store/vault-store'
import Sidebar from './components/sidebar/Sidebar'
import DocumentViewer from './components/viewer/DocumentViewer'
import AIChat from './components/ai-chat/AIChat'
import SearchOverlay from './components/search/SearchOverlay'
import SettingsModal from './components/settings/SettingsModal'

export default function App() {
  const { loadTree, loadSettings, isSearchOpen, openSearch, isSettingsOpen, setSettingsOpen, isAiPanelOpen, setAiPanelOpen } = useVaultStore()

  useEffect(() => { loadTree(); loadSettings() }, [])

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') { e.preventDefault(); openSearch() }
      if ((e.ctrlKey || e.metaKey) && e.key === ',') { e.preventDefault(); setSettingsOpen(true) }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [])

  return (
    <div className="flex flex-col h-screen bg-vault-bg overflow-hidden">
      {/* Top bar */}
      <div className="flex items-center h-9 bg-vault-sidebar border-b border-vault-border shrink-0 px-4 gap-3">
        <span className="text-sm font-semibold text-vault-text/70 select-none">⬡ Vault IA</span>
        <div className="flex-1" />
        <button
          onClick={openSearch}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-vault-panel hover:bg-vault-border text-vault-muted hover:text-vault-text transition-all text-xs"
        >
          <Search size={12} />
          <span>Rechercher</span>
          <kbd className="ml-1 text-[10px] opacity-50">Ctrl+K</kbd>
        </button>
        <button
          onClick={() => setAiPanelOpen(!isAiPanelOpen)}
          className={`px-2.5 py-1 rounded-md transition-all text-xs font-medium ${isAiPanelOpen ? 'bg-vault-accent/20 text-violet-400' : 'hover:bg-vault-panel text-vault-muted hover:text-vault-text'}`}
        >
          ✦ IA
        </button>
        <button
          onClick={() => setSettingsOpen(true)}
          className="p-1.5 rounded-md hover:bg-vault-panel text-vault-muted hover:text-vault-text transition-all"
        >
          <Settings size={14} />
        </button>
      </div>

      <div className="flex flex-1 min-h-0">
        <Sidebar />
        <DocumentViewer />
        {isAiPanelOpen && <AIChat />}
      </div>

      {isSearchOpen && <SearchOverlay />}
      {isSettingsOpen && <SettingsModal />}
    </div>
  )
}
