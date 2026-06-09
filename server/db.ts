import type { Database as SqlJsDb } from 'sql.js'
import path from 'path'
import os from 'os'
import fs from 'fs'
import { fileURLToPath } from 'url'

const DB_DIR = path.join(os.homedir(), '.vault-ia')
const DB_PATH = path.join(DB_DIR, 'vault.db')

let sqlDb: SqlJsDb | null = null
let saveTimer: ReturnType<typeof setTimeout> | null = null

function scheduleDbSave() {
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(persistDb, 400)
}

function persistDb() {
  if (!sqlDb) return
  fs.mkdirSync(DB_DIR, { recursive: true })
  fs.writeFileSync(DB_PATH, Buffer.from(sqlDb.export()))
}

class Stmt {
  constructor(private db: SqlJsDb, private sql: string) {}

  run(...params: unknown[]): void {
    const s = this.db.prepare(this.sql)
    s.run(params as never[])
    s.free()
    scheduleDbSave()
  }

  get(...params: unknown[]): Record<string, unknown> | undefined {
    const s = this.db.prepare(this.sql)
    if (params.length) s.bind(params as never[])
    const row = s.step() ? (s.getAsObject() as Record<string, unknown>) : undefined
    s.free()
    return row
  }

  all(...params: unknown[]): Record<string, unknown>[] {
    const s = this.db.prepare(this.sql)
    const rows: Record<string, unknown>[] = []
    if (params.length) s.bind(params as never[])
    while (s.step()) rows.push(s.getAsObject() as Record<string, unknown>)
    s.free()
    return rows
  }
}

class DB {
  constructor(private d: SqlJsDb) {}
  prepare(sql: string) { return new Stmt(this.d, sql) }
  exec(sql: string) { this.d.exec(sql); scheduleDbSave() }
  pragma(str: string) { this.d.run(`PRAGMA ${str}`) }
}

let instance: DB | null = null

export function getDb(): DB {
  if (!instance) throw new Error('DB not ready — call initDb() first')
  return instance
}

export async function initDb(): Promise<void> {
  const __dir = path.dirname(fileURLToPath(import.meta.url))
  const wasmPath = path.join(__dir, '..', 'node_modules', 'sql.js', 'dist')
  const initSqlJs = (await import('sql.js')).default

  const SQL = await initSqlJs({ locateFile: (f: string) => path.join(wasmPath, f) })

  fs.mkdirSync(DB_DIR, { recursive: true })
  sqlDb = fs.existsSync(DB_PATH)
    ? new SQL.Database(fs.readFileSync(DB_PATH))
    : new SQL.Database()

  instance = new DB(sqlDb)
  instance.pragma('foreign_keys = ON')

  instance.exec(`
    CREATE TABLE IF NOT EXISTS files (
      id         TEXT PRIMARY KEY,
      name       TEXT NOT NULL,
      path       TEXT UNIQUE NOT NULL,
      type       TEXT NOT NULL,
      size       INTEGER DEFAULT 0,
      content    TEXT DEFAULT '',
      summary    TEXT DEFAULT '',
      tags       TEXT DEFAULT '[]',
      folder     TEXT DEFAULT '',
      created_at INTEGER DEFAULT (strftime('%s','now')),
      updated_at INTEGER DEFAULT (strftime('%s','now')),
      indexed_at INTEGER
    );
    CREATE TABLE IF NOT EXISTS settings (
      key   TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `)

  process.on('exit', persistDb)
  process.on('SIGINT', () => { persistDb(); process.exit(0) })
}
