import type { FileNode, SearchResult, Settings } from '../types'

const enc = encodeURIComponent
const json = (r: Response) => r.json()
const post = (url: string, body: unknown) =>
  fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
const put = (url: string, body: unknown) =>
  fetch(url, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })

export type RagEvent =
  | { type: 'sources'; data: SearchResult[] }
  | { type: 'chunk';   data: string }
  | { type: 'done';    data: string }
  | { type: 'error';   data: string }

export const api = {
  vault: {
    getTree:      ()                              => fetch('/api/vault/tree').then<FileNode[]>(json),
    getFile:      (path: string)                  => fetch(`/api/vault/file?path=${enc(path)}`).then<{ content: string; type: string }>(json),
    saveFile:     (path: string, content: string) => put('/api/vault/file', { path, content }).then(json),
    createNote:   (folder: string, title: string) => post('/api/vault/note', { folder, title }).then<{ path: string }>(json),
    deleteFile:   (path: string)                  => fetch(`/api/vault/file?path=${enc(path)}`, { method: 'DELETE' }).then(json),
    importFile:   (name: string, content: string, folder?: string) =>
                                                     post('/api/vault/import-file', { name, content, folder }).then(json),
    createFolder: (path: string)                  => post('/api/vault/folder', { path }).then(json),
    openExternal: (path: string)                  => post('/api/vault/open', { path }),
    indexAll:     ()                              => post('/api/vault/index', {}).then<{ count: number }>(json),
    rawUrl:       (path: string)                  => `/api/vault/raw?path=${enc(path)}`,
  },
  search: {
    query: (q: string) => fetch(`/api/search?q=${enc(q)}`).then<SearchResult[]>(json),
  },
  ai: {
    async *chat(messages: Array<{ role: string; content: string }>): AsyncGenerator<RagEvent> {
      const resp = await post('/api/ai/chat', { messages })
      const reader = resp.body!.getReader()
      const dec = new TextDecoder()
      let buf = ''
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buf += dec.decode(value, { stream: true })
        const lines = buf.split('\n')
        buf = lines.pop() ?? ''
        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try { yield JSON.parse(line.slice(6)) as RagEvent } catch { /* skip */ }
          }
        }
      }
    }
  },
  settings: {
    get:          ()                              => fetch('/api/settings').then<Settings>(json),
    set:          (key: string, value: unknown)   => put('/api/settings', { key, value }).then(json),
  }
}
