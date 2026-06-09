import { useEffect, useRef } from 'react'
import { marked } from 'marked'
import { Edit3, Save, X, FileText, File } from 'lucide-react'
import { useVaultStore } from '../../store/vault-store'
import { api } from '../../api'

marked.setOptions({ breaks: true, gfm: true })

function MarkdownViewer({ content }: { content: string }) {
  return <div className="prose-vault" dangerouslySetInnerHTML={{ __html: marked(content) as string }} />
}

function MarkdownEditor() {
  const { editContent, setEditContent, saveEdit, cancelEdit } = useVaultStore()
  const ref = useRef<HTMLTextAreaElement>(null)
  useEffect(() => { ref.current?.focus() }, [])
  return (
    <textarea
      ref={ref} value={editContent} onChange={e => setEditContent(e.target.value)}
      onKeyDown={e => { if (e.ctrlKey && e.key === 's') { e.preventDefault(); saveEdit() }; if (e.key === 'Escape') cancelEdit() }}
      className="flex-1 bg-transparent text-vault-text font-mono text-sm p-0 resize-none focus:outline-none leading-relaxed w-full"
      style={{ userSelect: 'text' }} spellCheck={false}
    />
  )
}

function EmptyState() {
  const { newNote } = useVaultStore()
  return (
    <div className="flex flex-col items-center justify-center flex-1 text-vault-muted">
      <div className="w-16 h-16 rounded-2xl bg-vault-panel border border-vault-border flex items-center justify-center mb-4">
        <FileText size={24} />
      </div>
      <p className="text-sm font-medium text-vault-text/50 mb-1">Aucun fichier ouvert</p>
      <p className="text-xs mb-4">Sélectionnez un fichier dans la barre latérale</p>
      <button
        onClick={() => { const t = prompt('Titre:'); if (t) newNote('Notes', t) }}
        className="px-4 py-2 rounded-lg bg-vault-accent hover:bg-vault-accent-hover text-white text-sm font-medium transition-all"
      >Créer une note</button>
    </div>
  )
}

export default function DocumentViewer() {
  const { openFile, isEditing, startEdit, cancelEdit, saveEdit } = useVaultStore()
  const name = openFile ? openFile.path.split('/').pop() ?? '' : ''

  return (
    <div className="flex flex-col flex-1 min-w-0 bg-vault-bg border-r border-vault-border">
      {openFile && (
        <div className="flex items-center gap-3 px-4 h-9 border-b border-vault-border bg-vault-panel/50 shrink-0">
          <span className="text-sm font-medium text-vault-text/80 truncate flex-1">{name}</span>
          {openFile.type === 'note' && !isEditing && (
            <button onClick={startEdit} className="flex items-center gap-1 px-2 py-0.5 rounded text-xs text-vault-muted hover:text-vault-text hover:bg-vault-panel transition-all">
              <Edit3 size={11} /> Éditer
            </button>
          )}
          {isEditing && (
            <div className="flex gap-1">
              <button onClick={saveEdit} className="flex items-center gap-1 px-2 py-0.5 rounded text-xs bg-vault-accent hover:bg-vault-accent-hover text-white transition-all">
                <Save size={11} /> Sauver <kbd className="ml-1 opacity-60 text-[10px]">Ctrl+S</kbd>
              </button>
              <button onClick={cancelEdit} className="flex items-center gap-1 px-2 py-0.5 rounded text-xs text-vault-muted hover:text-vault-text hover:bg-vault-panel transition-all">
                <X size={11} /> Annuler
              </button>
            </div>
          )}
        </div>
      )}

      <div className="flex flex-col flex-1 min-h-0 overflow-y-auto p-6">
        {!openFile ? <EmptyState /> :
         openFile.type === 'note' ? (isEditing ? <MarkdownEditor /> : <MarkdownViewer content={openFile.content} />) :
         openFile.type === 'image' ? (
           <div className="flex flex-col items-center justify-center flex-1">
             <img src={openFile.content} alt={name} className="max-w-full max-h-full object-contain rounded-lg shadow-lg" />
           </div>
         ) :
         openFile.type === 'pdf' ? (
           <iframe src={api.vault.rawUrl(openFile.content)} className="flex-1 w-full border-0 rounded min-h-[500px]" title="PDF" />
         ) : (
           <div className="flex flex-col items-center justify-center flex-1 text-vault-muted gap-3">
             <File size={32} />
             <p className="text-sm">{name}</p>
             <button onClick={() => api.vault.openExternal(openFile.path)} className="px-4 py-2 rounded-lg bg-vault-panel hover:bg-vault-border text-vault-text text-sm transition-all">
               Ouvrir dans le système
             </button>
           </div>
         )
        }
      </div>
    </div>
  )
}
