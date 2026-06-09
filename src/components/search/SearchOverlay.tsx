import { useEffect, useRef, useState } from 'react'
import { Search, FileText, File, Image, X } from 'lucide-react'
import { useVaultStore } from '../../store/vault-store'

const TYPE_ICONS: Record<string, React.ReactNode> = {
  note:     <FileText size={14} className="text-blue-400 shrink-0" />,
  pdf:      <File     size={14} className="text-red-400 shrink-0" />,
  image:    <Image    size={14} className="text-green-400 shrink-0" />,
  document: <File     size={14} className="text-orange-400 shrink-0" />,
}

export default function SearchOverlay() {
  const { searchQuery, searchResults, doSearch, closeSearch, selectFile } = useVaultStore()
  const inputRef = useRef<HTMLInputElement>(null)
  const [selected, setSelected] = useState(0)

  useEffect(() => {
    inputRef.current?.focus()
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeSearch()
      if (e.key === 'ArrowDown') { e.preventDefault(); setSelected(s => Math.min(s + 1, searchResults.length - 1)) }
      if (e.key === 'ArrowUp') { e.preventDefault(); setSelected(s => Math.max(s - 1, 0)) }
      if (e.key === 'Enter' && searchResults[selected]) {
        selectFile(searchResults[selected].path)
        closeSearch()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [searchResults, selected])

  useEffect(() => { setSelected(0) }, [searchResults])

  return (
    <div
      className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-start justify-center pt-24"
      onClick={closeSearch}
    >
      <div
        className="w-[560px] bg-vault-panel border border-vault-border rounded-2xl shadow-2xl overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Search input */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-vault-border">
          <Search size={16} className="text-vault-muted shrink-0" />
          <input
            ref={inputRef}
            value={searchQuery}
            onChange={e => doSearch(e.target.value)}
            placeholder="Rechercher dans le Vault…"
            className="flex-1 bg-transparent text-vault-text text-sm placeholder-vault-muted focus:outline-none"
            style={{ userSelect: 'text' }}
          />
          {searchQuery && (
            <button onClick={() => doSearch('')} className="text-vault-muted hover:text-vault-text">
              <X size={14} />
            </button>
          )}
          <kbd className="px-1.5 py-0.5 text-[10px] text-vault-muted border border-vault-border rounded">Esc</kbd>
        </div>

        {/* Results */}
        <div className="max-h-80 overflow-y-auto">
          {!searchQuery ? (
            <p className="text-center text-vault-muted text-sm py-8">Commencez à taper pour rechercher…</p>
          ) : searchResults.length === 0 ? (
            <p className="text-center text-vault-muted text-sm py-8">Aucun résultat pour « {searchQuery} »</p>
          ) : (
            searchResults.map((r, i) => (
              <button
                key={r.id}
                className={`w-full flex items-start gap-3 px-4 py-2.5 hover:bg-vault-border/50 text-left transition-colors ${i === selected ? 'bg-vault-accent/10 border-l-2 border-vault-accent' : ''}`}
                onClick={() => { selectFile(r.path); closeSearch() }}
              >
                {TYPE_ICONS[r.type] ?? TYPE_ICONS.note}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-vault-text truncate">{r.name}</p>
                  <p className="text-xs text-vault-muted truncate">{r.path}</p>
                  {r.snippet && (
                    <p
                      className="text-xs text-vault-muted mt-0.5 line-clamp-1 search-highlight"
                      dangerouslySetInnerHTML={{ __html: r.snippet }}
                    />
                  )}
                </div>
              </button>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="flex gap-4 px-4 py-2 border-t border-vault-border">
          {[['↑↓', 'Naviguer'], ['↵', 'Ouvrir'], ['Esc', 'Fermer']].map(([k, l]) => (
            <div key={k} className="flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 text-[10px] bg-vault-bg border border-vault-border rounded text-vault-muted">{k}</kbd>
              <span className="text-[11px] text-vault-muted">{l}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
