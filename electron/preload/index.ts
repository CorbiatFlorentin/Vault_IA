import { contextBridge, ipcRenderer } from 'electron'

type AiEventCallback = (event: { type: string; data: unknown }) => void

const api = {
  window: {
    minimize: () => ipcRenderer.send('window:minimize'),
    maximize: () => ipcRenderer.send('window:maximize'),
    close:    () => ipcRenderer.send('window:close'),
  },
  vault: {
    getTree:      ()                       => ipcRenderer.invoke('vault:getTree'),
    getFile:      (path: string)           => ipcRenderer.invoke('vault:getFile', path),
    saveFile:     (path: string, c: string)=> ipcRenderer.invoke('vault:saveFile', path, c),
    createNote:   (folder: string, t: string) => ipcRenderer.invoke('vault:createNote', folder, t),
    deleteFile:   (path: string)           => ipcRenderer.invoke('vault:deleteFile', path),
    importFiles:  ()                       => ipcRenderer.invoke('vault:importFiles'),
    createFolder: (path: string)           => ipcRenderer.invoke('vault:createFolder', path),
    openExternal: (path: string)           => ipcRenderer.invoke('vault:openExternal', path),
    selectPath:   ()                       => ipcRenderer.invoke('vault:selectPath'),
    indexAll:     ()                       => ipcRenderer.invoke('vault:indexAll'),
  },
  search: {
    query: (q: string) => ipcRenderer.invoke('search:query', q),
  },
  ai: {
    chat: (messages: Array<{ role: 'user' | 'assistant'; content: string }>) =>
      ipcRenderer.invoke('ai:chat', messages),
    onEvent: (cb: AiEventCallback) => {
      const handler = (_: Electron.IpcRendererEvent, evt: unknown) => cb(evt as Parameters<AiEventCallback>[0])
      ipcRenderer.on('ai:event', handler)
      return () => ipcRenderer.removeListener('ai:event', handler)
    },
  },
  settings: {
    get: ()                           => ipcRenderer.invoke('settings:get'),
    set: (key: string, value: unknown)=> ipcRenderer.invoke('settings:set', key, value),
  },
}

contextBridge.exposeInMainWorld('api', api)
