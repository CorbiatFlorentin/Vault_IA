import { app, BrowserWindow, ipcMain, dialog, shell, protocol } from 'electron'
import path from 'path'
import fs from 'fs'
import { initDb } from './db'
import { getTree, getFileContent, saveFile, createNote, deleteFile, importFile, createFolder } from './vault-service'
import { indexFile, indexVault } from './indexer-service'
import { searchVault, streamChat } from './rag-service'
import { getSettings, setSetting, getVaultPath } from './settings-service'

const DEFAULT_FOLDERS = ['Notes', 'Documents', 'Clients', 'Projets', 'Archives', 'Images']

function createWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    frame: false,
    backgroundColor: '#0f0f14',
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: false  // needed to serve vault:// protocol files
    }
  })

  if (process.env['ELECTRON_RENDERER_URL']) {
    win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    win.loadFile(path.join(__dirname, '../../out/renderer/index.html'))
  }

  return win
}

function setupProtocol() {
  protocol.registerFileProtocol('vault', (request, callback) => {
    const vaultPath = getVaultPath()
    const rel = decodeURIComponent(request.url.slice('vault://'.length))
    callback({ path: path.join(vaultPath, rel) })
  })
}

function setupIPC(win: BrowserWindow) {
  // Window controls
  ipcMain.on('window:minimize', () => win.minimize())
  ipcMain.on('window:maximize', () => (win.isMaximized() ? win.unmaximize() : win.maximize()))
  ipcMain.on('window:close', () => win.close())

  // Vault: file tree
  ipcMain.handle('vault:getTree', () => {
    const vp = getVaultPath()
    fs.mkdirSync(vp, { recursive: true })
    return getTree(vp)
  })

  // Vault: read file
  ipcMain.handle('vault:getFile', (_, rel: string) => {
    return getFileContent(getVaultPath(), rel)
  })

  // Vault: save file
  ipcMain.handle('vault:saveFile', async (_, rel: string, content: string) => {
    saveFile(getVaultPath(), rel, content)
    await indexFile(getVaultPath(), rel)
    return { ok: true }
  })

  // Vault: new note
  ipcMain.handle('vault:createNote', async (_, folder: string, title: string) => {
    const rel = createNote(getVaultPath(), folder, title)
    await indexFile(getVaultPath(), rel)
    return rel
  })

  // Vault: delete
  ipcMain.handle('vault:deleteFile', (_, rel: string) => {
    deleteFile(getVaultPath(), rel)
    return { ok: true }
  })

  // Vault: import files via dialog
  ipcMain.handle('vault:importFiles', async () => {
    const res = await dialog.showOpenDialog(win, {
      properties: ['openFile', 'multiSelections'],
      filters: [
        { name: 'Tous', extensions: ['md', 'txt', 'pdf', 'docx', 'xlsx', 'jpg', 'jpeg', 'png', 'gif'] },
        { name: 'Tous les fichiers', extensions: ['*'] }
      ]
    })
    if (res.canceled) return []
    const imported: string[] = []
    for (const src of res.filePaths) {
      const rel = importFile(getVaultPath(), src, 'Documents')
      await indexFile(getVaultPath(), rel)
      imported.push(rel)
    }
    return imported
  })

  // Vault: create folder
  ipcMain.handle('vault:createFolder', (_, folderPath: string) => {
    createFolder(getVaultPath(), folderPath)
    return { ok: true }
  })

  // Vault: open in system
  ipcMain.handle('vault:openExternal', async (_, rel: string) => {
    await shell.openPath(path.join(getVaultPath(), rel))
  })

  // Vault: choose vault path
  ipcMain.handle('vault:selectPath', async () => {
    const res = await dialog.showOpenDialog(win, {
      properties: ['openDirectory', 'createDirectory'],
      title: 'Choisir le dossier Vault'
    })
    return res.canceled ? null : res.filePaths[0]
  })

  // Vault: index everything
  ipcMain.handle('vault:indexAll', async () => {
    const count = await indexVault(getVaultPath())
    return { count }
  })

  // Search
  ipcMain.handle('search:query', (_, q: string) => searchVault(q, 20))

  // AI chat (streaming via events)
  ipcMain.handle('ai:chat', async (_, messages: Array<{ role: 'user' | 'assistant'; content: string }>) => {
    for await (const event of streamChat(messages)) {
      win.webContents.send('ai:event', event)
    }
    return { done: true }
  })

  // Settings
  ipcMain.handle('settings:get', () => getSettings())
  ipcMain.handle('settings:set', (_, key: string, value: unknown) => {
    setSetting(key as Parameters<typeof setSetting>[0], value as never)
    return { ok: true }
  })
}

app.whenReady().then(async () => {
  await initDb()
  setupProtocol()

  const win = createWindow()
  setupIPC(win)

  // Ensure default vault structure
  const vp = getVaultPath()
  for (const folder of DEFAULT_FOLDERS) {
    fs.mkdirSync(path.join(vp, folder), { recursive: true })
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
