import { useEffect, useRef, useState } from 'react'
import { marked } from 'marked'
import { Send, Trash2, Bot, User, FileText, X, ChevronDown } from 'lucide-react'
import { useVaultStore } from '../../store/vault-store'
import { Message, SearchResult } from '../../types'

const SUGGESTIONS = [
  'Résume mes notes récentes',
  'Quels projets sont en cours ?',
  'Trouve les documents liés aux clients',
  'Quels risques sont mentionnés ?',
]

function Sources({ sources }: { sources: SearchResult[] }) {
  const [open, setOpen] = useState(false)
  if (!sources.length) return null
  return (
    <div className="mt-2">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1 text-xs text-vault-muted hover:text-vault-text transition-colors"
      >
        <FileText size={10} />
        <span>{sources.length} source{sources.length > 1 ? 's' : ''} consultée{sources.length > 1 ? 's' : ''}</span>
        <ChevronDown size={10} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="mt-1.5 flex flex-col gap-1">
          {sources.map(s => (
            <div key={s.id} className="flex items-start gap-1.5 px-2 py-1.5 rounded bg-vault-panel/50 border border-vault-border/50">
              <FileText size={10} className="text-violet-400 mt-0.5 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-medium text-vault-text/80 truncate">{s.name}</p>
                {s.snippet && (
                  <p
                    className="text-[11px] text-vault-muted mt-0.5 line-clamp-2 search-highlight"
                    dangerouslySetInnerHTML={{ __html: s.snippet }}
                  />
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function MessageBubble({ msg }: { msg: Message }) {
  const isUser = msg.role === 'user'
  const html = isUser ? msg.content : marked(msg.content) as string

  return (
    <div className={`flex gap-2 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}>
      {/* Avatar */}
      <div className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${isUser ? 'bg-vault-accent' : 'bg-violet-900/60 border border-violet-700/40'}`}>
        {isUser ? <User size={12} className="text-white" /> : <Bot size={12} className="text-violet-400" />}
      </div>

      {/* Bubble */}
      <div className={`max-w-[85%] ${isUser ? 'items-end' : 'items-start'} flex flex-col`}>
        <div className={`px-3 py-2 rounded-xl text-sm leading-relaxed ${
          isUser
            ? 'bg-vault-accent text-white rounded-tr-sm'
            : 'bg-vault-panel border border-vault-border rounded-tl-sm'
        }`}>
          {isUser ? (
            <p className="whitespace-pre-wrap">{msg.content}</p>
          ) : (
            <div
              className={`prose-ai ${msg.isStreaming && !msg.content ? 'cursor-blink' : ''} ${msg.isStreaming && msg.content ? 'cursor-blink' : ''}`}
              dangerouslySetInnerHTML={{ __html: html || (msg.isStreaming ? '' : 'Aucune réponse') }}
            />
          )}
        </div>
        {!isUser && msg.sources && <Sources sources={msg.sources} />}
      </div>
    </div>
  )
}

export default function AIChat() {
  const { messages, isAiLoading, sendMessage, clearChat, setAiPanelOpen } = useVaultStore()
  const [input, setInput] = useState('')
  const bottomRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  async function handleSend() {
    const text = input.trim()
    if (!text || isAiLoading) return
    setInput('')
    await sendMessage(text)
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  return (
    <div className="flex flex-col w-80 bg-vault-sidebar border-l border-vault-border shrink-0">
      {/* Header */}
      <div className="flex items-center gap-2 px-3 h-9 border-b border-vault-border shrink-0">
        <Bot size={14} className="text-violet-400" />
        <span className="text-sm font-medium text-vault-text/80 flex-1">Assistant IA</span>
        <button
          onClick={clearChat}
          className="p-1 rounded hover:bg-vault-panel text-vault-muted hover:text-vault-text transition-all"
          title="Effacer la conversation"
        >
          <Trash2 size={12} />
        </button>
        <button
          onClick={() => setAiPanelOpen(false)}
          className="p-1 rounded hover:bg-vault-panel text-vault-muted hover:text-vault-text transition-all"
        >
          <X size={12} />
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-3 py-3 flex flex-col gap-3">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center flex-1 gap-4">
            <div className="w-12 h-12 rounded-2xl bg-violet-900/30 border border-violet-700/30 flex items-center justify-center">
              <Bot size={20} className="text-violet-400" />
            </div>
            <div className="text-center">
              <p className="text-sm font-medium text-vault-text/60 mb-1">Assistant Vault IA</p>
              <p className="text-xs text-vault-muted">Posez une question sur votre Vault</p>
            </div>
            <div className="flex flex-col gap-1.5 w-full">
              {SUGGESTIONS.map(s => (
                <button
                  key={s}
                  onClick={() => { setInput(s); textareaRef.current?.focus() }}
                  className="text-left px-3 py-2 rounded-lg bg-vault-panel/60 hover:bg-vault-panel border border-vault-border/50 hover:border-vault-accent/30 text-xs text-vault-muted hover:text-vault-text transition-all"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map(msg => <MessageBubble key={msg.id} msg={msg} />)
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="px-3 py-2 border-t border-vault-border">
        <div className="flex items-end gap-2 bg-vault-panel border border-vault-border rounded-xl p-2 focus-within:border-vault-accent/50 transition-colors">
          <textarea
            ref={textareaRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Posez une question…"
            rows={1}
            disabled={isAiLoading}
            className="flex-1 bg-transparent text-sm text-vault-text placeholder-vault-muted resize-none focus:outline-none max-h-24 leading-relaxed"
            style={{ userSelect: 'text' }}
          />
          <button
            onClick={handleSend}
            disabled={!input.trim() || isAiLoading}
            className="p-1.5 rounded-lg bg-vault-accent hover:bg-vault-accent-hover disabled:opacity-40 disabled:cursor-not-allowed text-white transition-all shrink-0"
          >
            <Send size={13} />
          </button>
        </div>
        <p className="text-[10px] text-vault-muted mt-1 text-center">
          Entrée pour envoyer · Shift+Entrée pour nouvelle ligne
        </p>
      </div>
    </div>
  )
}
