import Anthropic from '@anthropic-ai/sdk'
import { getDb } from './db'
import { getSetting } from './settings-service'

export interface SearchResult {
  id: string
  name: string
  path: string
  type: string
  snippet: string
  score: number
}

export type RagEvent =
  | { type: 'sources'; data: SearchResult[] }
  | { type: 'chunk';   data: string }
  | { type: 'done';    data: string }
  | { type: 'error';   data: string }

export function searchVault(query: string, limit = 10): SearchResult[] {
  const db = getDb()

  // Escape FTS5 special characters
  const escaped = query.replace(/["]/g, '""').replace(/[*]/g, '')

  try {
    return db.prepare(`
      SELECT f.id, f.name, f.path, f.type,
             snippet(files_fts, 1, '<b>', '</b>', '…', 24) AS snippet,
             -bm25(files_fts) AS score
      FROM files_fts
      JOIN files f ON files_fts.rowid = f.rowid
      WHERE files_fts MATCH ?
      ORDER BY score DESC
      LIMIT ?
    `).all(`"${escaped}"`, limit) as SearchResult[]
  } catch {
    return db.prepare(`
      SELECT id, name, path, type,
             SUBSTR(content, 1, 200) AS snippet, 0 AS score
      FROM files WHERE name LIKE ? OR content LIKE ?
      LIMIT ?
    `).all(`%${query}%`, `%${query}%`, limit) as SearchResult[]
  }
}

export async function* streamChat(
  messages: Array<{ role: 'user' | 'assistant'; content: string }>
): AsyncGenerator<RagEvent> {
  const apiKey = getSetting('anthropicApiKey')

  if (!apiKey) {
    yield { type: 'error', data: "⚠️ Clé API Anthropic non configurée. Ouvrez **Paramètres** (⚙️) pour l'ajouter." }
    yield { type: 'done', data: '' }
    return
  }

  const lastUser = [...messages].reverse().find(m => m.role === 'user')
  if (!lastUser) { yield { type: 'done', data: '' }; return }

  // RAG: find relevant documents
  const results = searchVault(lastUser.content, 8)
  yield { type: 'sources', data: results }

  // Build context from top results
  const db = getDb()
  let context = ''
  if (results.length > 0) {
    context = '\n\n## Documents pertinents dans le Vault:\n\n'
    for (const r of results.slice(0, 5)) {
      const row = db.prepare('SELECT content FROM files WHERE id = ?').get(r.id) as { content: string } | undefined
      if (row?.content) {
        context += `### 📄 ${r.name}  \`${r.path}\`\n\`\`\`\n${row.content.slice(0, 1800)}\n\`\`\`\n\n`
      }
    }
  }

  const system = `Tu es l'assistant IA du Vault — un coffre-fort documentaire personnel.

RÈGLES STRICTES:
1. Réponds UNIQUEMENT à partir des documents fournis ci-dessous.
2. Si l'information n'est pas dans les documents, réponds: "Je n'ai pas trouvé cette information dans votre Vault."
3. Cite toujours tes sources: **Source: nomfichier.md**
4. Sois précis, structuré, utile.
5. Réponds en français sauf si la question est dans une autre langue.${context || '\n\n*Aucun document trouvé dans le Vault pour cette question.*'}`

  try {
    const client = new Anthropic({ apiKey })
    const stream = await client.messages.stream({
      model: 'claude-sonnet-4-6',
      max_tokens: 2048,
      system,
      messages
    })

    for await (const event of stream) {
      if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
        yield { type: 'chunk', data: event.delta.text }
      }
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err)
    yield { type: 'error', data: `Erreur API: ${msg}` }
  }

  yield { type: 'done', data: '' }
}
