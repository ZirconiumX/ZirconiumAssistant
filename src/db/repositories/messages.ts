import type { MessageRecord } from '../records.js'
import type { DatabaseHandle } from '../types.js'

interface MessageRow {
  id: string
  chat_jid: string
  role: 'system' | 'user' | 'assistant'
  content: string
  tokens: number
  created_at: number
}

function mapRow(row: MessageRow): MessageRecord {
  return {
    id: row.id,
    chatJid: row.chat_jid,
    role: row.role,
    content: row.content,
    tokens: row.tokens,
    createdAt: row.created_at,
  }
}

export class MessageRepository {
  constructor(private readonly db: DatabaseHandle) {}

  add(
    id: string,
    chatJid: string,
    role: 'system' | 'user' | 'assistant',
    content: string,
    tokens: number,
    now: number,
  ): MessageRecord {
    this.db
      .prepare('INSERT INTO messages (id, chat_jid, role, content, tokens, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(id, chatJid, role, content, tokens, now)
    return { id, chatJid, role, content, tokens, createdAt: now }
  }

  list(chatJid: string): MessageRecord[] {
    return (
      this.db
        .prepare('SELECT * FROM messages WHERE chat_jid = ? ORDER BY created_at, rowid')
        .all(chatJid) as MessageRow[]
    ).map(mapRow)
  }

  recent(chatJid: string, limit: number): MessageRecord[] {
    return (
      this.db
        .prepare(
          `SELECT * FROM (
             SELECT rowid AS _rowid, * FROM messages
             WHERE chat_jid = ? ORDER BY created_at DESC, rowid DESC LIMIT ?
           ) ORDER BY created_at, _rowid`,
        )
        .all(chatJid, limit) as MessageRow[]
    ).map(mapRow)
  }

  search(chatJid: string, query: string, limit = 5): MessageRecord[] {
    const escaped = query.replace(/[\\%_]/g, (char) => `\\${char}`)
    return (
      this.db
        .prepare(
          `SELECT * FROM messages
           WHERE chat_jid = ? AND content LIKE ? ESCAPE '\\'
           ORDER BY created_at DESC, rowid DESC LIMIT ?`,
        )
        .all(chatJid, `%${escaped}%`, limit) as MessageRow[]
    ).map(mapRow)
  }

  count(chatJid: string): number {
    const row = this.db
      .prepare('SELECT COUNT(*) AS count FROM messages WHERE chat_jid = ?')
      .get(chatJid) as { count: number }
    return row.count
  }

  deleteMany(chatJid: string, ids: string[]): void {
    if (ids.length === 0) return
    const placeholders = ids.map(() => '?').join(', ')
    this.db
      .prepare(`DELETE FROM messages WHERE chat_jid = ? AND id IN (${placeholders})`)
      .run(chatJid, ...ids)
  }

  deleteAll(chatJid: string): void {
    this.db.prepare('DELETE FROM messages WHERE chat_jid = ?').run(chatJid)
  }
}
