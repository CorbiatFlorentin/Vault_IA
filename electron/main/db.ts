import type { Database as SqlJsDatabase } from 'sql.js'
import { app } from 'electron'
import path from 'path'
import fs from 'fs'

let sqlDb: SqlJsDatabase | null = null
let dbFilePath: string
let saveTimer: ReturnType<typeof setTimeout> | null = null

function scheduleDbSave() {
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(persistDb, 400)
}

function persistDb() {
  if (!sqlDb) return
  fs.writeFileSync(dbFilePath, Buffer.from(sqlDb.export()))
}

// ── Compatibility wrapper matching better-sqlite3 API ──────────────────────────

class Stmt {
  constructor(private sqlDb: SqlJsDatabase, private sql: string) {}

  run(...params: unknown[]): void {
    const s = this.sqlDb.prepare(this.sql)
    s.run(params as never[])
    s.free()
    scheduleDbSave()
  }

  get(...params: unknown[]): Record<string, unknown> | undefined {
    const s = this.sqlDb.prepare(this.sql)
    if (params.length) s.bind(params as never[])
    const row = s.step() ? (s.getAsObject() as Record<string, unknown>) : undefined
    s.free()
    return row
  }

  all(...params: unknown[]): Record<string, unknown>[] {
    const s = this.sqlDb.prepare(this.sql)
    const rows: Record<string, unknown>[] = []
    if (params.length) s.bind(params as never[])
    while (s.step()) rows.push(s.getAsObject() as Record<string, unknown>)
    s.free()
    return rows
  }
}

class DB {
  constructor(private d: SqlJsDatabase) {}

  prepare(sql: string) { return new Stmt(this.d, sql) }

  exec(sql: string) {
    this.d.exec(sql)
    scheduleDbSave()
  }

  pragma(str: string) { this.d.run(`PRAGMA ${str}`) }
}

let instance: DB | null = null

export function getDb(): DB {
  if (!instance) throw new Error('DB not initialized — call initDb() first')
  return instance
}

export async function initDb(): Promise<void> {
  const initSqlJs = (await import('sql.js')).default

  dbFilePath = path.join(app.getPath('userData'), 'vault.db')

  const locateFile = (f: string) => {
    const base = app.isPackaged
      ? path.join(process.resourcesPath, 'app.asar.unpacked', 'node_modules', 'sql.js', 'dist')
      : path.join(app.getAppPath(), 'node_modules', 'sql.js', 'dist')
    return path.join(base, f)
  }

  const SQL = await initSqlJs({ locateFile })

  sqlDb = fs.existsSync(dbFilePath)
    ? new SQL.Database(fs.readFileSync(dbFilePath))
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

    CREATE VIRTUAL TABLE IF NOT EXISTS files_fts USING fts5(
      name, content, summary, tags,
      content='files', content_rowid='rowid'
    );

    CREATE TRIGGER IF NOT EXISTS files_ai AFTER INSERT ON files BEGIN
      INSERT INTO files_fts(rowid, name, content, summary, tags)
      VALUES (new.rowid, new.name, new.content, new.summary, new.tags);
    END;

    CREATE TRIGGER IF NOT EXISTS files_ad AFTER DELETE ON files BEGIN
      INSERT INTO files_fts(files_fts, rowid, name, content, summary, tags)
      VALUES ('delete', old.rowid, old.name, old.content, old.summary, old.tags);
    END;

    CREATE TRIGGER IF NOT EXISTS files_au AFTER UPDATE ON files BEGIN
      INSERT INTO files_fts(files_fts, rowid, name, content, summary, tags)
      VALUES ('delete', old.rowid, old.name, old.content, old.summary, old.tags);
      INSERT INTO files_fts(rowid, name, content, summary, tags)
      VALUES (new.rowid, new.name, new.content, new.summary, new.tags);
    END;

    CREATE TABLE IF NOT EXISTS conversations (
      id         TEXT PRIMARY KEY,
      title      TEXT DEFAULT 'Nouvelle conversation',
      created_at INTEGER DEFAULT (strftime('%s','now')),
      updated_at INTEGER DEFAULT (strftime('%s','now'))
    );

    CREATE TABLE IF NOT EXISTS messages (
      id              TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL,
      role            TEXT NOT NULL CHECK(role IN ('user','assistant')),
      content         TEXT NOT NULL,
      sources         TEXT DEFAULT '[]',
      created_at      INTEGER DEFAULT (strftime('%s','now'))
    );

    CREATE TABLE IF NOT EXISTS settings (
      key   TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `)

  app.on('before-quit', persistDb)
}
