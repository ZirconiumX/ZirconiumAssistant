import type { BookmarkRecord, NoteRecord, TodoRecord } from '../records.js'
import type { DatabaseHandle } from '../types.js'

interface TodoRow {
  id: number
  chat_jid: string
  sender_jid: string
  content: string
  done: number
  created_at: number
  done_at: number | null
}

function mapTodo(row: TodoRow): TodoRecord {
  return {
    id: row.id,
    chatJid: row.chat_jid,
    senderJid: row.sender_jid,
    content: row.content,
    done: row.done === 1,
    createdAt: row.created_at,
    doneAt: row.done_at,
  }
}

export class TodoRepository {
  constructor(private readonly db: DatabaseHandle) {}

  add(chatJid: string, senderJid: string, content: string, now: number): TodoRecord {
    const result = this.db
      .prepare('INSERT INTO todos (chat_jid, sender_jid, content, done, created_at, done_at) VALUES (?, ?, ?, 0, ?, NULL)')
      .run(chatJid, senderJid, content, now)
    return {
      id: Number(result.lastInsertRowid),
      chatJid,
      senderJid,
      content,
      done: false,
      createdAt: now,
      doneAt: null,
    }
  }

  list(chatJid: string, includeDone = false): TodoRecord[] {
    const sql = includeDone
      ? 'SELECT * FROM todos WHERE chat_jid = ? ORDER BY done, created_at'
      : 'SELECT * FROM todos WHERE chat_jid = ? AND done = 0 ORDER BY created_at'
    return (this.db.prepare(sql).all(chatJid) as TodoRow[]).map(mapTodo)
  }

  complete(chatJid: string, id: number, now: number): boolean {
    const result = this.db
      .prepare('UPDATE todos SET done = 1, done_at = ? WHERE chat_jid = ? AND id = ? AND done = 0')
      .run(now, chatJid, id)
    return result.changes > 0
  }

  remove(chatJid: string, id: number): boolean {
    return this.db.prepare('DELETE FROM todos WHERE chat_jid = ? AND id = ?').run(chatJid, id).changes > 0
  }

  count(chatJid: string): number {
    const row = this.db
      .prepare('SELECT COUNT(*) AS count FROM todos WHERE chat_jid = ? AND done = 0')
      .get(chatJid) as { count: number }
    return row.count
  }
}

interface NoteRow {
  id: number
  chat_jid: string
  sender_jid: string
  title: string
  content: string
  created_at: number
}

function mapNote(row: NoteRow): NoteRecord {
  return {
    id: row.id,
    chatJid: row.chat_jid,
    senderJid: row.sender_jid,
    title: row.title,
    content: row.content,
    createdAt: row.created_at,
  }
}

export class NoteRepository {
  constructor(private readonly db: DatabaseHandle) {}

  add(chatJid: string, senderJid: string, title: string, content: string, now: number): NoteRecord {
    const result = this.db
      .prepare('INSERT INTO notes (chat_jid, sender_jid, title, content, created_at) VALUES (?, ?, ?, ?, ?)')
      .run(chatJid, senderJid, title, content, now)
    return { id: Number(result.lastInsertRowid), chatJid, senderJid, title, content, createdAt: now }
  }

  list(chatJid: string): NoteRecord[] {
    return (
      this.db.prepare('SELECT * FROM notes WHERE chat_jid = ? ORDER BY created_at DESC').all(chatJid) as NoteRow[]
    ).map(mapNote)
  }

  find(chatJid: string, id: number): NoteRecord | undefined {
    const row = this.db.prepare('SELECT * FROM notes WHERE chat_jid = ? AND id = ?').get(chatJid, id) as
      | NoteRow
      | undefined
    return row ? mapNote(row) : undefined
  }

  remove(chatJid: string, id: number): boolean {
    return this.db.prepare('DELETE FROM notes WHERE chat_jid = ? AND id = ?').run(chatJid, id).changes > 0
  }
}

interface BookmarkRow {
  id: number
  chat_jid: string
  sender_jid: string
  content: string
  created_at: number
}

function mapBookmark(row: BookmarkRow): BookmarkRecord {
  return {
    id: row.id,
    chatJid: row.chat_jid,
    senderJid: row.sender_jid,
    content: row.content,
    createdAt: row.created_at,
  }
}

export class BookmarkRepository {
  constructor(private readonly db: DatabaseHandle) {}

  add(chatJid: string, senderJid: string, content: string, now: number): BookmarkRecord {
    const result = this.db
      .prepare('INSERT INTO bookmarks (chat_jid, sender_jid, content, created_at) VALUES (?, ?, ?, ?)')
      .run(chatJid, senderJid, content, now)
    return { id: Number(result.lastInsertRowid), chatJid, senderJid, content, createdAt: now }
  }

  list(chatJid: string, limit = 20): BookmarkRecord[] {
    return (
      this.db
        .prepare('SELECT * FROM bookmarks WHERE chat_jid = ? ORDER BY created_at DESC LIMIT ?')
        .all(chatJid, limit) as BookmarkRow[]
    ).map(mapBookmark)
  }

  remove(chatJid: string, id: number): boolean {
    return this.db.prepare('DELETE FROM bookmarks WHERE chat_jid = ? AND id = ?').run(chatJid, id).changes > 0
  }
}
