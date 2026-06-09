import { useState, useEffect } from 'react'
import { X, Eye, EyeOff, FolderOpen, Key, Database, Info } from 'lucide-react'
import { useVaultStore } from '../../store/vault-store'
import { api } from '../../api'

export default function SettingsModal() {
  const { settings, saveSetting, setSettingsOpen, loadTree } = useVaultStore()
  const [apiKey, setApiKey] = useState(settings?.anthropicApiKey ?? '')
  const [vaultPath, setVaultPath] = useState(settings?.vaultPath ?? '')
  const [showKey, setShowKey] = useState(false)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    if (settings) { setApiKey(settings.anthropicApiKey); setVaultPath(settings.vaultPath) }
  }, [settings])

  async function handleSaveApiKey() {
    await saveSetting('anthropicApiKey', apiKey)
    setSaved(true); setTimeout(() => setSaved(false), 2000)
  }

  async function handleSaveVaultPath() {
    await saveSetting('vaultPath', vaultPath)
    await loadTree()
    alert(`✅ Vault path mis à jour. Pensez à ré-indexer.`)
  }

  async function handleIndexAll() {
    const r = await api.vault.indexAll()
    await loadTree()
    alert(`✅ ${r.count} fichiers indexés.`)
  }

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center" onClick={() => setSettingsOpen(false)}>
      <div className="w-[480px] bg-vault-panel border border-vault-border rounded-2xl shadow-2xl overflow-hidden" onClick={e => e.stopPropagation()}>
        <div className="flex items-center gap-2 px-5 py-4 border-b border-vault-border">
          <span className="text-sm font-semibold text-vault-text flex-1">Paramètres</span>
          <button onClick={() => setSettingsOpen(false)} className="p-1 rounded-lg hover:bg-vault-border text-vault-muted hover:text-vault-text transition-all">
            <X size={14} />
          </button>
        </div>

        <div className="p-5 flex flex-col gap-5">
          {/* API Key */}
          <div className="flex flex-col gap-2">
            <label className="flex items-center gap-2 text-xs font-medium text-vault-text/70 uppercase tracking-wider">
              <Key size={12} /> Clé API Anthropic
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <input
                  type={showKey ? 'text' : 'password'} value={apiKey} onChange={e => setApiKey(e.target.value)}
                  placeholder="sk-ant-..."
                  className="w-full bg-vault-bg border border-vault-border rounded-lg px-3 py-2 text-sm text-vault-text placeholder-vault-muted focus:outline-none focus:border-vault-accent pr-9"
                  style={{ userSelect: 'text' }}
                />
                <button onClick={() => setShowKey(!showKey)} className="absolute right-2 top-1/2 -translate-y-1/2 text-vault-muted hover:text-vault-text">
                  {showKey ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
              <button
                onClick={handleSaveApiKey}
                className={`px-3 py-2 rounded-lg text-sm font-medium transition-all ${saved ? 'bg-green-600 text-white' : 'bg-vault-accent hover:bg-vault-accent-hover text-white'}`}
              >{saved ? '✓' : 'Sauver'}</button>
            </div>
            <div className="flex items-start gap-1.5 px-2.5 py-2 bg-blue-900/20 border border-blue-700/30 rounded-lg">
              <Info size={12} className="text-blue-400 mt-0.5 shrink-0" />
              <p className="text-xs text-blue-300/80">Obtenez votre clé sur <span className="text-blue-400 font-medium">console.anthropic.com</span>. Stockée localement.</p>
            </div>
          </div>

          {/* Vault path */}
          <div className="flex flex-col gap-2">
            <label className="flex items-center gap-2 text-xs font-medium text-vault-text/70 uppercase tracking-wider">
              <FolderOpen size={12} /> Dossier Vault
            </label>
            <div className="flex gap-2">
              <input
                value={vaultPath} onChange={e => setVaultPath(e.target.value)}
                placeholder="C:\Users\...\Documents\VaultIA"
                className="flex-1 bg-vault-bg border border-vault-border rounded-lg px-3 py-2 text-sm text-vault-muted focus:outline-none focus:border-vault-accent"
                style={{ userSelect: 'text' }}
              />
              <button onClick={handleSaveVaultPath} className="px-3 py-2 rounded-lg text-sm bg-vault-accent hover:bg-vault-accent-hover text-white transition-all">OK</button>
            </div>
            <p className="text-xs text-vault-muted">Chemin absolu du dossier vault sur votre machine.</p>
          </div>

          {/* Indexing */}
          <div className="flex flex-col gap-2">
            <label className="flex items-center gap-2 text-xs font-medium text-vault-text/70 uppercase tracking-wider">
              <Database size={12} /> Indexation
            </label>
            <button onClick={handleIndexAll} className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-vault-bg border border-vault-border hover:border-vault-accent/50 text-sm text-vault-text hover:text-violet-400 transition-all">
              Indexer tout le Vault maintenant
            </button>
          </div>

          <div className="px-3 py-3 bg-vault-bg rounded-lg border border-vault-border text-center">
            <p className="text-xs text-vault-muted"><span className="font-medium text-vault-text">Vault IA</span> v0.1.0 · Express + React + Claude</p>
          </div>
        </div>
      </div>
    </div>
  )
}
