import fs from 'fs'
import path from 'path'
import { getDb } from './db'

export type FileType = 'folder' | 'note' | 'pdf' | 'image' | 'document' | 'other'

export interface FileNode {
  id: string
  name: string
  path: string
  type: FileType
  children?: FileNode[]
  size?: number
  updatedAt?: number
}

export function getFileType(name: string): FileType {
  const ext = path.extname(name).toLowerCase()
  if (['.md', '.txt'].includes(ext)) return 'note'
  if (ext === '.pdf') return 'pdf'
  if (['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg'].includes(ext)) return 'image'
  if (['.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx'].includes(ext)) return 'document'
  return 'other'
}

export function getTree(vaultPath: string): FileNode[] {
  if (!fs.existsSync(vaultPath)) return []

  function build(dir: string): FileNode[] {
    return fs.readdirSync(dir, { withFileTypes: true })
      .filter(e => !e.name.startsWith('.') && e.name !== 'node_modules')
      .map(entry => {
        const full = path.join(dir, entry.name)
        const rel = path.relative(vaultPath, full).replace(/\\/g, '/')
        if (entry.isDirectory()) {
          return { id: `d:${rel}`, name: entry.name, path: rel, type: 'folder' as FileType, children: build(full) }
        }
        const stats = fs.statSync(full)
        return { id: `f:${rel}`, name: entry.name, path: rel, type: getFileType(entry.name), size: stats.size, updatedAt: stats.mtimeMs }
      })
      .sort((a, b) => {
        if (a.type === 'folder' && b.type !== 'folder') return -1
        if (a.type !== 'folder' && b.type === 'folder') return 1
        return a.name.localeCompare(b.name)
      })
  }

  return build(vaultPath)
}

export function getFileContent(vaultPath: string, rel: string): { content: string; type: FileType } {
  const full = path.join(vaultPath, rel)
  const type = getFileType(path.basename(rel))

  if (type === 'note') {
    return { content: fs.readFileSync(full, 'utf-8'), type }
  }
  if (type === 'image') {
    const b64 = fs.readFileSync(full).toString('base64')
    const ext = path.extname(rel).slice(1).replace('jpg', 'jpeg')
    return { content: `data:image/${ext};base64,${b64}`, type }
  }
  return { content: full, type }
}

export function saveFile(vaultPath: string, rel: string, content: string): void {
  const full = path.join(vaultPath, rel)
  fs.mkdirSync(path.dirname(full), { recursive: true })
  fs.writeFileSync(full, content, 'utf-8')
}

export function createNote(vaultPath: string, folder: string, title: string): string {
  const safe = title.replace(/[<>:"/\\|?*]/g, '-')
  const dir = path.join(vaultPath, folder)
  fs.mkdirSync(dir, { recursive: true })
  const rel = `${folder}/${safe}.md`.replace(/\\/g, '/')
  const full = path.join(vaultPath, rel)
  fs.writeFileSync(full, `# ${title}\n\n*Créé le ${new Date().toLocaleDateString('fr-FR')}*\n\n`, 'utf-8')
  return rel
}

export function deleteFile(vaultPath: string, rel: string): void {
  const full = path.join(vaultPath, rel)
  if (fs.statSync(full).isDirectory()) {
    fs.rmSync(full, { recursive: true, force: true })
  } else {
    fs.unlinkSync(full)
  }
  getDb().prepare('DELETE FROM files WHERE path = ?').run(rel)
}

export function importFile(vaultPath: string, src: string, targetFolder: string): string {
  const name = path.basename(src)
  const dir = path.join(vaultPath, targetFolder)
  fs.mkdirSync(dir, { recursive: true })
  fs.copyFileSync(src, path.join(dir, name))
  return `${targetFolder}/${name}`.replace(/\\/g, '/')
}

export function createFolder(vaultPath: string, folderPath: string): void {
  fs.mkdirSync(path.join(vaultPath, folderPath), { recursive: true })
}
