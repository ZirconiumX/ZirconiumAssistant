import type { ReminderRecord } from '../records.js'
import type { DatabaseHandle } from '../types.js'

interface ReminderRow {
  id: number
  chat_jid: string
  sender_jid: string
  message: string
  due_at: number
  sent_at: number | null
}

function mapRow(row: ReminderRow): ReminderRecord {
  return {
    id: row.id,
    chatJid: row.chat_jid,
    senderJid: row.sender_jid,
    message: row.message,
    dueAt: row.due_at,
    sentAt: row.sent_at,
  }
}

export class ReminderRepository {
  constructor(private readonly db: DatabaseHandle) {}

  create(chatJid: string, senderJid: string, message: string, dueAt: number): ReminderRecord {
    const result = this.db
      .prepare('INSERT INTO reminders (chat_jid, sender_jid, message, due_at, sent_at) VALUES (?, ?, ?, ?, NULL)')
      .run(chatJid, senderJid, message, dueAt)
    return { id: Number(result.lastInsertRowid), chatJid, senderJid, message, dueAt, sentAt: null }
  }

  listDue(now: number, limit = 20): ReminderRecord[] {
    return (
      this.db
        .prepare('SELECT * FROM reminders WHERE sent_at IS NULL AND due_at <= ? ORDER BY due_at LIMIT ?')
        .all(now, limit) as ReminderRow[]
    ).map(mapRow)
  }

  markSent(id: number, now: number): void {
    this.db.prepare('UPDATE reminders SET sent_at = ? WHERE id = ?').run(now, id)
  }

  countPending(): number {
    const row = this.db.prepare('SELECT COUNT(*) AS count FROM reminders WHERE sent_at IS NULL').get() as {
      count: number
    }
    return row.count
  }

  listPending(chatJid: string, limit = 10): ReminderRecord[] {
    return (
      this.db
        .prepare('SELECT * FROM reminders WHERE chat_jid = ? AND sent_at IS NULL ORDER BY due_at LIMIT ?')
        .all(chatJid, limit) as ReminderRow[]
    ).map(mapRow)
  }

  findPendingById(chatJid: string, id: number): ReminderRecord | undefined {
    const row = this.db
      .prepare('SELECT * FROM reminders WHERE chat_jid = ? AND id = ? AND sent_at IS NULL')
      .get(chatJid, id) as ReminderRow | undefined
    return row ? mapRow(row) : undefined
  }

  deletePending(chatJid: string, id: number): boolean {
    const result = this.db
      .prepare('DELETE FROM reminders WHERE chat_jid = ? AND id = ? AND sent_at IS NULL')
      .run(chatJid, id)
    return result.changes > 0
  }

  countPendingForChat(chatJid: string): number {
    const row = this.db
      .prepare('SELECT COUNT(*) AS count FROM reminders WHERE chat_jid = ? AND sent_at IS NULL')
      .get(chatJid) as { count: number }
    return row.count
  }
}
