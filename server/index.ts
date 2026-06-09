import express from 'express'
import cors from 'cors'
import path from 'path'
import fs from 'fs'
import os from 'os'
import { fileURLToPath } from 'url'
import { initDb } from './db.js'
import { getTree, getFileContent, saveFile, createNote, deleteFile, createFolder, getFileType } from './vault-service.js'
import { indexFile, indexVault } from './indexer-service.js'
import { searchVault, streamChat } from './rag-service.js'
import { getSettings, setSetting, getVaultPath } from './settings-service.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PORT = 3001
const IS_SERVE = process.argv.includes('--serve')

const app = express()
app.use(cors())
app.use(express.json({ limit: '100mb' }))

// ── Vault ──────────────────────────────────────────────────────────────────────
app.get('/api/vault/tree', (_, res) => {
  const vp = getVaultPath()
  fs.mkdirSync(vp, { recursive: true })
  res.json(getTree(vp))
})

app.get('/api/vault/file', (req, res) => {
  try {
    const rel = req.query.path as string
    res.json(getFileContent(getVaultPath(), rel))
  } catch (e) { res.status(500).json({ error: String(e) }) }
})

// Serve raw vault files (for PDFs etc.)
app.get('/api/vault/raw', (req, res) => {
  const rel = req.query.path as string
  const full = path.join(getVaultPath(), rel)
  if (!fs.existsSync(full)) return res.status(404).send('Not found')
  res.sendFile(full)
})

app.put('/api/vault/file', async (req, res) => {
  const { path: rel, content } = req.body
  saveFile(getVaultPath(), rel, content)
  await indexFile(getVaultPath(), rel)
  res.json({ ok: true })
})

app.post('/api/vault/note', async (req, res) => {
  const { folder, title } = req.body
  const rel = createNote(getVaultPath(), folder, title)
  await indexFile(getVaultPath(), rel)
  res.json({ path: rel })
})

app.delete('/api/vault/file', (req, res) => {
  const rel = req.query.path as string
  deleteFile(getVaultPath(), rel)
  res.json({ ok: true })
})

app.post('/api/vault/import-file', async (req, res) => {
  const { name, content, folder = 'Documents' } = req.body
  const vp = getVaultPath()
  const targetDir = path.join(vp, folder)
  fs.mkdirSync(targetDir, { recursive: true })
  const targetPath = path.join(targetDir, name)
  const rel = `${folder}/${name}`
  if (typeof content === 'string' && content.startsWith('data:')) {
    const b64 = content.split(',')[1]
    fs.writeFileSync(targetPath, Buffer.from(b64, 'base64'))
  } else {
    fs.writeFileSync(targetPath, content, 'utf-8')
  }
  await indexFile(vp, rel)
  res.json({ path: rel })
})

app.post('/api/vault/folder', (req, res) => {
  createFolder(getVaultPath(), req.body.path)
  res.json({ ok: true })
})

app.post('/api/vault/index', async (_, res) => {
  const count = await indexVault(getVaultPath())
  res.json({ count })
})

app.post('/api/vault/open', async (req, res) => {
  const full = path.join(getVaultPath(), req.body.path)
  try {
    const { default: open } = await import('open')
    await open(full)
  } catch { /* ignore */ }
  res.json({ ok: true })
})

// ── Search ─────────────────────────────────────────────────────────────────────
app.get('/api/search', (req, res) => {
  const q = req.query.q as string
  res.json(searchVault(q, 20))
})

// ── AI Chat (SSE streaming) ────────────────────────────────────────────────────
app.post('/api/ai/chat', async (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream')
  res.setHeader('Cache-Control', 'no-cache')
  res.setHeader('Connection', 'keep-alive')
  res.flushHeaders()

  try {
    for await (const event of streamChat(req.body.messages)) {
      res.write(`data: ${JSON.stringify(event)}\n\n`)
    }
  } catch (e) {
    res.write(`data: ${JSON.stringify({ type: 'error', data: String(e) })}\n\n`)
  }
  res.end()
})

// ── Settings ───────────────────────────────────────────────────────────────────
app.get('/api/settings', (_, res) => res.json(getSettings()))
app.put('/api/settings', (req, res) => {
  setSetting(req.body.key, req.body.value)
  res.json({ ok: true })
})

// ── Serve frontend in production ───────────────────────────────────────────────
if (IS_SERVE) {
  const distPath = path.join(__dirname, '..', 'dist')
  app.use(express.static(distPath))
  app.get('*', (_, res) => res.sendFile(path.join(distPath, 'index.html')))
}

// ── Start ──────────────────────────────────────────────────────────────────────
async function start() {
  await initDb()

  const vp = getVaultPath()
  for (const f of ['Notes', 'Documents', 'Clients', 'Projets', 'Archives', 'Images']) {
    fs.mkdirSync(path.join(vp, f), { recursive: true })
  }

  app.listen(PORT, async () => {
    console.log(`\n🗄️  Vault IA  →  http://localhost:${PORT}`)
    console.log(`📂  Vault     →  ${vp}\n`)
    if (IS_SERVE) {
      const { default: open } = await import('open')
      open(`http://localhost:${PORT}`)
    }
  })
}

start().catch(console.error)
