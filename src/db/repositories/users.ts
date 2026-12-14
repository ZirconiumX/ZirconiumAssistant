import type { UserRecord } from '../records.js'
import type { DatabaseHandle } from '../types.js'

interface UserRow {
  jid: string
  name: string | null
  created_at: number
  updated_at: number
}

function mapRow(row: UserRow): UserRecord {
  return { jid: row.jid, name: row.name, createdAt: row.created_at, updatedAt: row.updated_at }
}

export class UserRepository {
  constructor(private readonly db: DatabaseHandle) {}

  upsert(jid: string, name: string | null, now: number): void {
    this.db
      .prepare(
        `INSERT INTO users (jid, name, created_at, updated_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(jid) DO UPDATE SET
           name = COALESCE(excluded.name, users.name),
           updated_at = excluded.updated_at`,
      )
      .run(jid, name, now, now)
  }

  find(jid: string): UserRecord | undefined {
    const row = this.db.prepare('SELECT * FROM users WHERE jid = ?').get(jid) as UserRow | undefined
    return row ? mapRow(row) : undefined
  }

  count(): number {
    const row = this.db.prepare('SELECT COUNT(*) AS count FROM users').get() as { count: number }
    return row.count
  }

  listAll(limit = 50): UserRecord[] {
    return (
      this.db.prepare('SELECT * FROM users ORDER BY updated_at DESC LIMIT ?').all(limit) as UserRow[]
    ).map(mapRow)
  }
}
