import { useRef, useState } from 'react'
import { ChevronRight, ChevronDown, FileText, Folder, FolderOpen,
  File, Plus, Upload, FolderPlus, Trash2, ExternalLink } from 'lucide-react'
import { useVaultStore } from '../../store/vault-store'
import { api } from '../../api'
import { FileNode } from '../../types'

const FILE_ICONS: Record<string, React.ReactNode> = {
  note:     <FileText size={14} className="text-blue-400 shrink-0" />,
  pdf:      <File     size={14} className="text-red-400 shrink-0" />,
  image:    <File     size={14} className="text-green-400 shrink-0" />,
  document: <File     size={14} className="text-orange-400 shrink-0" />,
  other:    <File     size={14} className="text-vault-muted shrink-0" />,
}

function TreeNode({ node, depth = 0 }: { node: FileNode; depth?: number }) {
  const [open, setOpen] = useState(depth < 1)
  const { selectFile, openFile, removeFile, newNote } = useVaultStore()
  const isActive = openFile?.path === node.path
  const indent = depth * 12 + 8

  async function handleDelete(e: React.MouseEvent) {
    e.stopPropagation()
    if (confirm(`Supprimer "${node.name}" ?`)) await removeFile(node.path)
  }

  if (node.type === 'folder') {
    return (
      <div>
        <div
          className="flex items-center gap-1.5 py-0.5 pr-2 cursor-pointer hover:bg-white/5 rounded-md group"
          style={{ paddingLeft: indent }}
          onClick={() => setOpen(!open)}
        >
          {open ? <ChevronDown size={12} className="text-vault-muted shrink-0" /> : <ChevronRight size={12} className="text-vault-muted shrink-0" />}
          {open ? <FolderOpen size={14} className="text-yellow-400 shrink-0" /> : <Folder size={14} className="text-yellow-400 shrink-0" />}
          <span className="text-sm text-vault-text/80 truncate flex-1">{node.name}</span>
          <button
            onClick={e => { e.stopPropagation(); const t = prompt('Titre:'); if (t) newNote(node.path, t) }}
            className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-white/10 text-vault-muted hover:text-vault-text"
            title="Nouvelle note ici"
          ><Plus size={11} /></button>
        </div>
        {open && node.children && <div>{node.children.map(c => <TreeNode key={c.id} node={c} depth={depth + 1} />)}</div>}
      </div>
    )
  }

  return (
    <div
      className={`flex items-center gap-1.5 py-0.5 pr-2 cursor-pointer rounded-md group ${isActive ? 'sidebar-item-active' : 'hover:bg-white/5'}`}
      style={{ paddingLeft: indent + 14 }}
      onClick={() => selectFile(node.path)}
    >
      {FILE_ICONS[node.type] ?? FILE_ICONS.other}
      <span className={`text-sm truncate flex-1 ${isActive ? 'text-violet-300' : 'text-vault-text/70'}`}>{node.name}</span>
      <div className="opacity-0 group-hover:opacity-100 flex gap-0.5">
        <button onClick={e => { e.stopPropagation(); api.vault.openExternal(node.path) }} className="p-0.5 rounded hover:bg-white/10 text-vault-muted hover:text-vault-text" title="Ouvrir">
          <ExternalLink size={10} />
        </button>
        <button onClick={handleDelete} className="p-0.5 rounded hover:bg-red-500/20 text-vault-muted hover:text-red-400" title="Supprimer">
          <Trash2 size={10} />
        </button>
      </div>
    </div>
  )
}

export default function Sidebar() {
  const { fileTree, newNote, loadTree } = useVaultStore()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [showNewFolder, setShowNewFolder] = useState(false)
  const [folderName, setFolderName] = useState('')

  async function handleImportFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? [])
    for (const file of files) {
      const content = await new Promise<string>((resolve) => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result as string)
        if (file.type.startsWith('text/') || file.name.endsWith('.md') || file.name.endsWith('.txt')) {
          reader.readAsText(file)
        } else {
          reader.readAsDataURL(file)
        }
      })
      await api.vault.importFile(file.name, content)
    }
    await loadTree()
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  async function handleNewFolder() {
    if (!folderName.trim()) return
    await api.vault.createFolder(folderName.trim())
    setFolderName(''); setShowNewFolder(false)
    await loadTree()
  }

  return (
    <div className="flex flex-col w-56 bg-vault-sidebar border-r border-vault-border shrink-0 overflow-hidden">
      <div className="flex items-center gap-1 px-2 py-2 border-b border-vault-border">
        <button
          onClick={() => { const t = prompt('Titre de la note:'); if (t) newNote('Notes', t) }}
          className="flex-1 flex items-center justify-center gap-1 py-1 rounded-md bg-vault-accent/20 hover:bg-vault-accent/30 text-violet-400 text-xs font-medium transition-all"
        >
          <Plus size={12} /> Note
        </button>
        <button
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center justify-center gap-1 px-2 py-1 rounded-md hover:bg-vault-panel text-vault-muted hover:text-vault-text text-xs transition-all"
          title="Importer fichiers"
        ><Upload size={12} /></button>
        <button
          onClick={() => setShowNewFolder(!showNewFolder)}
          className="flex items-center justify-center gap-1 px-2 py-1 rounded-md hover:bg-vault-panel text-vault-muted hover:text-vault-text text-xs transition-all"
          title="Nouveau dossier"
        ><FolderPlus size={12} /></button>
        <input ref={fileInputRef} type="file" multiple className="hidden" onChange={handleImportFiles} />
      </div>

      {showNewFolder && (
        <div className="flex gap-1 px-2 py-1.5 border-b border-vault-border">
          <input
            autoFocus value={folderName} onChange={e => setFolderName(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') handleNewFolder(); if (e.key === 'Escape') setShowNewFolder(false) }}
            placeholder="Nom du dossier"
            className="flex-1 bg-vault-bg border border-vault-border rounded px-2 py-0.5 text-xs text-vault-text focus:outline-none focus:border-vault-accent"
            style={{ userSelect: 'text' }}
          />
          <button onClick={handleNewFolder} className="px-1.5 text-xs rounded bg-vault-accent hover:bg-vault-accent-hover text-white">OK</button>
        </div>
      )}

      <div className="flex-1 overflow-y-auto py-1 px-1">
        {fileTree.length === 0 ? (
          <div className="text-center text-vault-muted text-xs py-8 px-4">
            <p className="mb-2">Vault vide</p>
            <button onClick={() => api.vault.indexAll().then(() => loadTree())} className="text-violet-400 hover:text-violet-300 underline">Indexer maintenant</button>
          </div>
        ) : fileTree.map(node => <TreeNode key={node.id} node={node} />)}
      </div>

      <div className="border-t border-vault-border px-2 py-1.5">
        <button
          onClick={() => api.vault.indexAll().then(() => loadTree())}
          className="w-full flex items-center justify-center gap-1.5 py-1 rounded text-vault-muted hover:text-vault-text text-xs hover:bg-vault-panel transition-all"
        >
          Ré-indexer le Vault
        </button>
      </div>
    </div>
  )
}
