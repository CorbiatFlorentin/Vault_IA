import fs from 'fs'
import path from 'path'
import { v4 as uuidv4 } from 'uuid'
import { getDb } from './db'
import { getFileType } from './vault-service'

async function extractText(fullPath: string, type: string): Promise<string> {
  try {
    if (type === 'note') {
      return fs.readFileSync(fullPath, 'utf-8')
        .replace(/#{1,6}\s+/g, '')
        .replace(/\*\*(.+?)\*\*/g, '$1')
        .replace(/\*(.+?)\*/g, '$1')
        .replace(/`(.+?)`/g, '$1')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/^>\s+/gm, '')
    }
    if (type === 'pdf') {
      const pdfParse = (await import('pdf-parse')).default
      const data = await pdfParse(fs.readFileSync(fullPath))
      return data.text
    }
  } catch { /* ignore */ }
  return ''
}

export async function indexFile(vaultPath: string, rel: string): Promise<void> {
  const full = path.join(vaultPath, rel)
  if (!fs.existsSync(full)) return

  const name = path.basename(rel)
  const type = getFileType(name)
  if (type === 'folder') return

  const stats = fs.statSync(full)
  const content = await extractText(full, type)
  const folder = path.dirname(rel).replace(/\\/g, '/')

  const db = getDb()
  const existing = db.prepare('SELECT id FROM files WHERE path = ?').get(rel)

  if (existing) {
    db.prepare(`
      UPDATE files SET name=?, content=?, size=?, folder=?, updated_at=unixepoch(), indexed_at=unixepoch()
      WHERE path=?
    `).run(name, content, stats.size, folder, rel)
  } else {
    db.prepare(`
      INSERT INTO files (id, name, path, type, size, content, folder, indexed_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, unixepoch())
    `).run(uuidv4(), name, rel, type, stats.size, content, folder)
  }
}

export async function indexVault(vaultPath: string): Promise<number> {
  let count = 0

  async function walk(dir: string) {
    if (!fs.existsSync(dir)) return
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith('.') || entry.name === 'node_modules') continue
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) {
        await walk(full)
      } else {
        await indexFile(vaultPath, path.relative(vaultPath, full).replace(/\\/g, '/'))
        count++
      }
    }
  }

  await walk(vaultPath)
  return count
}
