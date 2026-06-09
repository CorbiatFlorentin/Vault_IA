import Anthropic from '@anthropic-ai/sdk'
import { getDb } from './db.js'
import { getSettings } from './settings-service.js'

export interface SearchResult {
  id: string; name: string; path: string; type: string; snippet: string; score: number
}

export type RagEvent =
  | { type: 'sources'; data: SearchResult[] }
  | { type: 'chunk';   data: string }
  | { type: 'done';    data: string }
  | { type: 'error';   data: string }

function escapeRe(s: string) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') }

export function searchVault(query: string, limit = 10): SearchResult[] {
  if (!query.trim()) return []
  const terms = query.toLowerCase().split(/\s+/).filter(t => t.length > 1)
  if (!terms.length) return []

  const rows = getDb().prepare(
    'SELECT id, name, path, type, SUBSTR(content,1,10000) AS content FROM files'
  ).all() as Array<{ id: string; name: string; path: string; type: string; content: string }>

  return rows
    .map(row => {
      const hay = `${row.name} ${row.content}`.toLowerCase()
      let score = 0
      let firstIdx = -1
      for (const t of terms) {
        const re = new RegExp(escapeRe(t), 'g')
        const matches = hay.match(re)
        if (matches) {
          score += matches.length
          if (firstIdx < 0) firstIdx = hay.indexOf(t)
        }
      }
      const start = Math.max(0, (firstIdx >= 0 ? firstIdx : 0) - 50)
      const rawSnip = row.content.slice(start, start + 200)
      const snippet = terms.reduce((s, t) =>
        s.replace(new RegExp(`(${escapeRe(t)})`, 'gi'), '<b>$1</b>'), rawSnip)
      return { id: row.id, name: row.name, path: row.path, type: row.type, snippet, score }
    })
    .filter(r => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
}

export async function* streamChat(
  messages: Array<{ role: 'user' | 'assistant'; content: string }>
): AsyncGenerator<RagEvent> {
  const { anthropicApiKey: apiKey } = getSettings()

  if (!apiKey) {
    yield { type: 'error', data: "⚠️ Clé API Anthropic non configurée. Cliquez sur ⚙️ Paramètres pour l'ajouter." }
    yield { type: 'done', data: '' }
    return
  }

  const lastUser = [...messages].reverse().find(m => m.role === 'user')
  if (!lastUser) { yield { type: 'done', data: '' }; return }

  const results = searchVault(lastUser.content, 8)
  yield { type: 'sources', data: results }

  const db = getDb()
  let context = ''
  if (results.length > 0) {
    context = '\n\n## Documents pertinents dans le Vault:\n\n'
    for (const r of results.slice(0, 5)) {
      const row = db.prepare('SELECT content FROM files WHERE id = ?').get(r.id) as { content: string } | undefined
      if (row?.content) context += `### 📄 ${r.name}  \`${r.path}\`\n\`\`\`\n${row.content.slice(0, 1800)}\n\`\`\`\n\n`
    }
  }

  const system = `Tu es l'assistant IA du Vault — un coffre-fort documentaire personnel.

RÈGLES:
1. Réponds UNIQUEMENT à partir des documents fournis.
2. Si l'information n'est pas dans les documents: "Je n'ai pas trouvé cette information dans votre Vault."
3. Cite toujours tes sources: **Source: nomfichier.md**
4. Réponds en français sauf si la question est dans une autre langue.${context || '\n\n*Aucun document trouvé pour cette question.*'}`

  try {
    const client = new Anthropic({ apiKey })
    const stream = await client.messages.stream({
      model: 'claude-sonnet-4-6',
      max_tokens: 2048,
      system,
      messages
    })
    for await (const event of stream) {
      if (event.type === 'content_block_delta' && event.delta.type === 'text_delta')
        yield { type: 'chunk', data: event.delta.text }
    }
  } catch (err) {
    yield { type: 'error', data: `Erreur API: ${err instanceof Error ? err.message : String(err)}` }
  }

  yield { type: 'done', data: '' }
}
