import type { ChatRecord } from '../records.js'
import { DbError } from '../../core/errors.js'
import type { DatabaseHandle } from '../types.js'

interface ChatRow {
  jid: string
  type: string
  name: string | null
  ai_mode: number
  persona_id: number | null
  model: string | null
  created_at: number
  updated_at: number
}

function mapRow(row: ChatRow): ChatRecord {
  return {
    jid: row.jid,
    type: row.type === 'group' ? 'group' : 'dm',
    name: row.name,
    aiMode: row.ai_mode === 1,
    personaId: row.persona_id,
    model: row.model,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export class ChatRepository {
  constructor(private readonly db: DatabaseHandle) {}

  find(jid: string): ChatRecord | undefined {
    const row = this.db.prepare('SELECT * FROM chats WHERE jid = ?').get(jid) as ChatRow | undefined
    return row ? mapRow(row) : undefined
  }

  getOrCreate(
    jid: string,
    type: 'dm' | 'group',
    now: number,
    defaults: { aiMode?: boolean } = {},
  ): ChatRecord {
    const existing = this.find(jid)
    if (existing) {
      this.db.prepare('UPDATE chats SET updated_at = ? WHERE jid = ?').run(now, jid)
      return { ...existing, updatedAt: now }
    }

    this.db
      .prepare(
        `INSERT INTO chats (jid, type, name, ai_mode, persona_id, model, created_at, updated_at)
         VALUES (?, ?, NULL, ?, NULL, NULL, ?, ?)`,
      )
      .run(jid, type, defaults.aiMode ? 1 : 0, now, now)

    const created = this.find(jid)
    if (!created) throw new DbError(`Failed to create chat record for ${jid}`)
    return created
  }

  setAiMode(jid: string, enabled: boolean, now: number): void {
    this.db
      .prepare('UPDATE chats SET ai_mode = ?, updated_at = ? WHERE jid = ?')
      .run(enabled ? 1 : 0, now, jid)
  }

  setPersona(jid: string, personaId: number | null, now: number): void {
    this.db.prepare('UPDATE chats SET persona_id = ?, updated_at = ? WHERE jid = ?').run(personaId, now, jid)
  }

  setModel(jid: string, model: string | null, now: number): void {
    this.db.prepare('UPDATE chats SET model = ?, updated_at = ? WHERE jid = ?').run(model, now, jid)
  }

  count(): number {
    const row = this.db.prepare('SELECT COUNT(*) AS count FROM chats').get() as { count: number }
    return row.count
  }

  listAll(): ChatRecord[] {
    return (this.db.prepare('SELECT * FROM chats ORDER BY created_at').all() as ChatRow[]).map(mapRow)
  }

  listWithAiMode(): ChatRecord[] {
    return (
      this.db.prepare('SELECT * FROM chats WHERE ai_mode = 1 ORDER BY created_at').all() as ChatRow[]
    ).map(mapRow)
  }
}
