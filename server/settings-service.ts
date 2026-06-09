import { getDb } from './db.js'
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
  const rows = getDb().prepare('SELECT key, value FROM settings').all() as { key: string; value: string }[]
  const s = { ...DEFAULTS }
  for (const r of rows) {
    try { (s as Record<string, unknown>)[r.key] = JSON.parse(r.value) } catch {}
  }
  return s
}

export function setSetting<K extends keyof Settings>(key: K, value: Settings[K]): void {
  getDb().prepare(
    `INSERT INTO settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`
  ).run(key, JSON.stringify(value))
}

export function getVaultPath(): string {
  const row = getDb().prepare('SELECT value FROM settings WHERE key = ?').get('vaultPath') as { value: string } | undefined
  if (!row) return DEFAULTS.vaultPath
  try { return JSON.parse(row.value) } catch { return DEFAULTS.vaultPath }
}
