import type { FactRecord } from '../records.js'
import type { DatabaseHandle } from '../types.js'

interface FactRow {
  id: number
  chat_jid: string
  content: string
  created_at: number
}

function mapRow(row: FactRow): FactRecord {
  return { id: row.id, chatJid: row.chat_jid, content: row.content, createdAt: row.created_at }
}

/** Durable facts the agent remembers about a chat. */
export class FactRepository {
  constructor(private readonly db: DatabaseHandle) {}

  add(chatJid: string, content: string, now: number): FactRecord {
    const result = this.db
      .prepare('INSERT INTO facts (chat_jid, content, created_at) VALUES (?, ?, ?)')
      .run(chatJid, content, now)
    return { id: Number(result.lastInsertRowid), chatJid, content, createdAt: now }
  }

  list(chatJid: string, limit = 10): FactRecord[] {
    return (
      this.db
        .prepare(
          'SELECT * FROM facts WHERE chat_jid = ? ORDER BY created_at DESC, id DESC LIMIT ?',
        )
        .all(chatJid, limit) as FactRow[]
    ).map(mapRow)
  }

  search(chatJid: string, query: string, limit = 5): FactRecord[] {
    const escaped = query.replace(/[\\%_]/g, (char) => `\\${char}`)
    return (
      this.db
        .prepare(
          `SELECT * FROM facts WHERE chat_jid = ? AND content LIKE ? ESCAPE '\\'
           ORDER BY created_at DESC, id DESC LIMIT ?`,
        )
        .all(chatJid, `%${escaped}%`, limit) as FactRow[]
    ).map(mapRow)
  }

  findById(chatJid: string, id: number): FactRecord | undefined {
    const row = this.db
      .prepare('SELECT * FROM facts WHERE chat_jid = ? AND id = ?')
      .get(chatJid, id) as FactRow | undefined
    return row ? mapRow(row) : undefined
  }

  has(chatJid: string, content: string): boolean {
    const row = this.db
      .prepare('SELECT 1 FROM facts WHERE chat_jid = ? AND content = ? LIMIT 1')
      .get(chatJid, content) as { 1: number } | undefined
    return row !== undefined
  }

  remove(chatJid: string, id: number): boolean {
    const result = this.db.prepare('DELETE FROM facts WHERE chat_jid = ? AND id = ?').run(chatJid, id)
    return result.changes > 0
  }

  count(chatJid: string): number {
    const row = this.db
      .prepare('SELECT COUNT(*) AS count FROM facts WHERE chat_jid = ?')
      .get(chatJid) as { count: number }
    return row.count
  }
}
