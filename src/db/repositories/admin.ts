import type { WarningRecord, XpRecord } from '../records.js'
import type { DatabaseHandle } from '../types.js'

/** Runtime enable/disable switches for commands. */
export class CommandStateRepository {
  constructor(private readonly db: DatabaseHandle) {}

  isEnabled(command: string): boolean {
    const row = this.db
      .prepare('SELECT enabled FROM command_state WHERE command = ?')
      .get(command) as { enabled: number } | undefined
    return row === undefined || row.enabled === 1
  }

  setEnabled(command: string, enabled: boolean, now: number): void {
    this.db
      .prepare(
        `INSERT INTO command_state (command, enabled, updated_at) VALUES (?, ?, ?)
         ON CONFLICT(command) DO UPDATE SET enabled = excluded.enabled, updated_at = excluded.updated_at`,
      )
      .run(command, enabled ? 1 : 0, now)
  }

  listDisabled(): string[] {
    return (
      this.db.prepare('SELECT command FROM command_state WHERE enabled = 0 ORDER BY command').all() as Array<{
        command: string
      }>
    ).map((row) => row.command)
  }
}

/** Per-group key/value settings (welcome, antilink, ...). */
export class GroupSettingsRepository {
  constructor(private readonly db: DatabaseHandle) {}

  get(chatJid: string, key: string): string | undefined {
    const row = this.db
      .prepare('SELECT value FROM group_settings WHERE chat_jid = ? AND key = ?')
      .get(chatJid, key) as { value: string } | undefined
    return row?.value
  }

  set(chatJid: string, key: string, value: string, now: number): void {
    this.db
      .prepare(
        `INSERT INTO group_settings (chat_jid, key, value, updated_at) VALUES (?, ?, ?, ?)
         ON CONFLICT(chat_jid, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      )
      .run(chatJid, key, value, now)
  }

  all(chatJid: string): Record<string, string> {
    const rows = this.db
      .prepare('SELECT key, value FROM group_settings WHERE chat_jid = ?')
      .all(chatJid) as Array<{ key: string; value: string }>
    return Object.fromEntries(rows.map((row) => [row.key, row.value]))
  }
}

interface WarningRow {
  id: number
  chat_jid: string
  user_jid: string
  reason: string | null
  created_at: number
}

function mapWarning(row: WarningRow): WarningRecord {
  return {
    id: row.id,
    chatJid: row.chat_jid,
    userJid: row.user_jid,
    reason: row.reason,
    createdAt: row.created_at,
  }
}

export class WarningRepository {
  constructor(private readonly db: DatabaseHandle) {}

  add(chatJid: string, userJid: string, reason: string | null, now: number): WarningRecord {
    const result = this.db
      .prepare('INSERT INTO warnings (chat_jid, user_jid, reason, created_at) VALUES (?, ?, ?, ?)')
      .run(chatJid, userJid, reason, now)
    return { id: Number(result.lastInsertRowid), chatJid, userJid, reason, createdAt: now }
  }

  count(chatJid: string, userJid: string): number {
    const row = this.db
      .prepare('SELECT COUNT(*) AS count FROM warnings WHERE chat_jid = ? AND user_jid = ?')
      .get(chatJid, userJid) as { count: number }
    return row.count
  }

  list(chatJid: string, userJid: string): WarningRecord[] {
    return (
      this.db
        .prepare('SELECT * FROM warnings WHERE chat_jid = ? AND user_jid = ? ORDER BY created_at')
        .all(chatJid, userJid) as WarningRow[]
    ).map(mapWarning)
  }

  reset(chatJid: string, userJid: string): number {
    return this.db.prepare('DELETE FROM warnings WHERE chat_jid = ? AND user_jid = ?').run(chatJid, userJid)
      .changes
  }
}

interface XpRow {
  chat_jid: string
  user_jid: string
  xp: number
  updated_at: number
}

function mapXp(row: XpRow): XpRecord {
  return { chatJid: row.chat_jid, userJid: row.user_jid, xp: row.xp, updatedAt: row.updated_at }
}

export class XpRepository {
  constructor(private readonly db: DatabaseHandle) {}

  add(chatJid: string, userJid: string, amount: number, now: number): XpRecord {
    this.db
      .prepare(
        `INSERT INTO xp (chat_jid, user_jid, xp, updated_at) VALUES (?, ?, ?, ?)
         ON CONFLICT(chat_jid, user_jid) DO UPDATE SET xp = xp.xp + excluded.xp, updated_at = excluded.updated_at`,
      )
      .run(chatJid, userJid, amount, now)
    return this.get(chatJid, userJid) ?? { chatJid, userJid, xp: amount, updatedAt: now }
  }

  get(chatJid: string, userJid: string): XpRecord | undefined {
    const row = this.db
      .prepare('SELECT * FROM xp WHERE chat_jid = ? AND user_jid = ?')
      .get(chatJid, userJid) as XpRow | undefined
    return row ? mapXp(row) : undefined
  }

  top(chatJid: string, limit = 10): XpRecord[] {
    return (
      this.db
        .prepare('SELECT * FROM xp WHERE chat_jid = ? ORDER BY xp DESC LIMIT ?')
        .all(chatJid, limit) as XpRow[]
    ).map(mapXp)
  }
}
