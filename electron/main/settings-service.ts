import { getDb } from './db'
import path from 'path'
import os from 'os'

export interface Settings {
  vaultPath: string
  anthropicApiKey: string
  theme: 'dark' | 'light'
  autoIndex: boolean
}

const DEFAULTS: Settings = {
  vaultPath: path.join(os.homedir(), 'Documents', 'VaultIA'),
  anthropicApiKey: '',
  theme: 'dark',
  autoIndex: true
}

export function getSettings(): Settings {
  const db = getDb()
  const rows = db.prepare('SELECT key, value FROM settings').all() as { key: string; value: string }[]
  const s = { ...DEFAULTS }
  for (const row of rows) {
    try { (s as Record<string, unknown>)[row.key] = JSON.parse(row.value) } catch {}
  }
  return s
}

export function getSetting<K extends keyof Settings>(key: K): Settings[K] {
  const db = getDb()
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as { value: string } | undefined
  if (!row) return DEFAULTS[key]
  try { return JSON.parse(row.value) } catch { return DEFAULTS[key] }
}

export function setSetting<K extends keyof Settings>(key: K, value: Settings[K]): void {
  const db = getDb()
  db.prepare(`
    INSERT INTO settings (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `).run(key, JSON.stringify(value))
}

export function getVaultPath(): string {
  return getSetting('vaultPath')
}
