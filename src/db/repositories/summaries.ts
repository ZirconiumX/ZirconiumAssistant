import type { SummaryRecord } from '../records.js'
import type { DatabaseHandle } from '../types.js'

interface SummaryRow {
  chat_jid: string
  summary: string
  up_to_message_id: string | null
  updated_at: number
}

function mapRow(row: SummaryRow): SummaryRecord {
  return {
    chatJid: row.chat_jid,
    summary: row.summary,
    upToMessageId: row.up_to_message_id,
    updatedAt: row.updated_at,
  }
}

export class SummaryRepository {
  constructor(private readonly db: DatabaseHandle) {}

  find(chatJid: string): SummaryRecord | undefined {
    const row = this.db.prepare('SELECT * FROM summaries WHERE chat_jid = ?').get(chatJid) as
      | SummaryRow
      | undefined
    return row ? mapRow(row) : undefined
  }

  upsert(chatJid: string, summary: string, upToMessageId: string | null, now: number): SummaryRecord {
    this.db
      .prepare(
        `INSERT INTO summaries (chat_jid, summary, up_to_message_id, updated_at) VALUES (?, ?, ?, ?)
         ON CONFLICT(chat_jid) DO UPDATE SET
           summary = excluded.summary,
           up_to_message_id = excluded.up_to_message_id,
           updated_at = excluded.updated_at`,
      )
      .run(chatJid, summary, upToMessageId, now)
    return { chatJid, summary, upToMessageId, updatedAt: now }
  }

  delete(chatJid: string): void {
    this.db.prepare('DELETE FROM summaries WHERE chat_jid = ?').run(chatJid)
  }
}
