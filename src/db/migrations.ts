export interface Migration {
  version: number
  name: string
  sql: string
}

/**
 * Ordered, append-only list of schema migrations. Never edit an applied
 * migration; add a new one instead.
 */
export const migrations: Migration[] = [
  {
    version: 1,
    name: 'initial schema',
    sql: `
      CREATE TABLE chats (
        jid TEXT PRIMARY KEY,
        type TEXT NOT NULL DEFAULT 'dm' CHECK (type IN ('dm', 'group')),
        name TEXT,
        ai_mode INTEGER NOT NULL DEFAULT 0 CHECK (ai_mode IN (0, 1)),
        persona_id INTEGER,
        model TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE users (
        jid TEXT PRIMARY KEY,
        name TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE personas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        system_prompt TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE messages (
        id TEXT PRIMARY KEY,
        chat_jid TEXT NOT NULL REFERENCES chats(jid) ON DELETE CASCADE,
        role TEXT NOT NULL CHECK (role IN ('system', 'user', 'assistant')),
        content TEXT NOT NULL,
        tokens INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX idx_messages_chat_created ON messages(chat_jid, created_at);

      CREATE TABLE summaries (
        chat_jid TEXT PRIMARY KEY REFERENCES chats(jid) ON DELETE CASCADE,
        summary TEXT NOT NULL,
        up_to_message_id TEXT,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE reminders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        chat_jid TEXT NOT NULL,
        sender_jid TEXT NOT NULL,
        message TEXT NOT NULL,
        due_at INTEGER NOT NULL,
        sent_at INTEGER
      );
      CREATE INDEX idx_reminders_due ON reminders(due_at);

      CREATE TABLE usage_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        chat_jid TEXT NOT NULL,
        model TEXT NOT NULL,
        prompt_tokens INTEGER NOT NULL DEFAULT 0,
        completion_tokens INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX idx_usage_chat_created ON usage_log(chat_jid, created_at);

      CREATE TABLE settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
    `,
  },
  {
    version: 2,
    name: 'usage sender',
    sql: `
      ALTER TABLE usage_log ADD COLUMN sender_jid TEXT;
      CREATE INDEX idx_usage_sender_created ON usage_log(sender_jid, created_at);
    `,
  },
  {
    version: 3,
    name: 'facts and scheduled messages',
    sql: `
      CREATE TABLE facts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        chat_jid TEXT NOT NULL,
        content TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX idx_facts_chat_created ON facts(chat_jid, created_at);

      CREATE TABLE scheduled_messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        chat_jid TEXT NOT NULL,
        sender_jid TEXT NOT NULL,
        message TEXT NOT NULL,
        due_at INTEGER NOT NULL,
        sent_at INTEGER
      );
      CREATE INDEX idx_scheduled_due ON scheduled_messages(due_at);
    `,
  },
]
