export type FileType = 'folder' | 'note' | 'pdf' | 'image' | 'document' | 'other'

export interface FileNode {
  id: string; name: string; path: string; type: FileType
  children?: FileNode[]; size?: number; updatedAt?: number
}

export interface SearchResult {
  id: string; name: string; path: string; type: string; snippet: string; score: number
}

export interface Message {
  id: string; role: 'user' | 'assistant'; content: string
  sources?: SearchResult[]; isStreaming?: boolean
}

export interface Settings {
  vaultPath: string; anthropicApiKey: string; theme: 'dark' | 'light'; autoIndex: boolean
}
