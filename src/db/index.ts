import Database from 'better-sqlite3'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { DbError } from '../core/errors.js'
import type { Logger } from '../core/logger.js'
import { migrations } from './migrations.js'
import type { DatabaseHandle } from './types.js'

/**
 * Opens (creating the parent directory if needed), configures and migrates
 * the SQLite database.
 */
export function openDatabase(file: string, logger: Logger): DatabaseHandle {
  if (file !== ':memory:') {
    mkdirSync(dirname(file), { recursive: true })
  }

  let db: DatabaseHandle
  try {
    db = new Database(file)
  } catch (error) {
    throw new DbError(`Failed to open database at ${file}`, { cause: error })
  }

  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')
  migrate(db, logger)
  return db
}

export function migrate(db: DatabaseHandle, logger: Logger): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at INTEGER NOT NULL
    )
  `)

  const applied = new Set(
    (db.prepare('SELECT version FROM migrations').all() as Array<{ version: number }>).map((row) => row.version),
  )

  for (const migration of migrations) {
    if (applied.has(migration.version)) continue
    const apply = db.transaction(() => {
      db.exec(migration.sql)
      db.prepare('INSERT INTO migrations (version, name, applied_at) VALUES (?, ?, ?)').run(
        migration.version,
        migration.name,
        Date.now(),
      )
    })
    try {
      apply()
      logger.info({ version: migration.version, name: migration.name }, 'applied database migration')
    } catch (error) {
      throw new DbError(`Failed to apply migration ${migration.version} (${migration.name})`, { cause: error })
    }
  }
}
