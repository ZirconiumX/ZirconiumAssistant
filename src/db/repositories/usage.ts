import type { DatabaseHandle } from '../types.js'

export class UsageRepository {
  constructor(private readonly db: DatabaseHandle) {}

  record(
    chatJid: string,
    senderJid: string,
    model: string,
    promptTokens: number,
    completionTokens: number,
    now: number,
  ): void {
    this.db
      .prepare(
        `INSERT INTO usage_log (chat_jid, sender_jid, model, prompt_tokens, completion_tokens, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(chatJid, senderJid, model, promptTokens, completionTokens, now)
  }

  /** Total tokens (prompt + completion) consumed by a sender since a timestamp. */
  tokensSince(senderJid: string, since: number): number {
    const row = this.db
      .prepare(
        `SELECT COALESCE(SUM(prompt_tokens + completion_tokens), 0) AS total
         FROM usage_log WHERE sender_jid = ? AND created_at >= ?`,
      )
      .get(senderJid, since) as { total: number }
    return row.total
  }

  /** Total tokens consumed across all senders since a timestamp. */
  totalSince(since: number): number {
    const row = this.db
      .prepare(
        `SELECT COALESCE(SUM(prompt_tokens + completion_tokens), 0) AS total
         FROM usage_log WHERE created_at >= ?`,
      )
      .get(since) as { total: number }
    return row.total
  }
}
