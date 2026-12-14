export interface ChatRecord {
  jid: string
  type: 'dm' | 'group'
  name: string | null
  aiMode: boolean
  personaId: number | null
  model: string | null
  createdAt: number
  updatedAt: number
}

export interface UserRecord {
  jid: string
  name: string | null
  createdAt: number
  updatedAt: number
}

export interface PersonaRecord {
  id: number
  name: string
  systemPrompt: string
  createdAt: number
}

export interface ReminderRecord {
  id: number
  chatJid: string
  senderJid: string
  message: string
  dueAt: number
  sentAt: number | null
}

export interface MessageRecord {
  id: string
  chatJid: string
  role: 'system' | 'user' | 'assistant'
  content: string
  tokens: number
  createdAt: number
}

export interface SummaryRecord {
  chatJid: string
  summary: string
  upToMessageId: string | null
  updatedAt: number
}

export interface FactRecord {
  id: number
  chatJid: string
  content: string
  createdAt: number
}

export interface ScheduledMessageRecord {
  id: number
  chatJid: string
  senderJid: string
  message: string
  dueAt: number
  sentAt: number | null
}

export interface TodoRecord {
  id: number
  chatJid: string
  senderJid: string
  content: string
  done: boolean
  createdAt: number
  doneAt: number | null
}

export interface NoteRecord {
  id: number
  chatJid: string
  senderJid: string
  title: string
  content: string
  createdAt: number
}

export interface BookmarkRecord {
  id: number
  chatJid: string
  senderJid: string
  content: string
  createdAt: number
}

export interface WarningRecord {
  id: number
  chatJid: string
  userJid: string
  reason: string | null
  createdAt: number
}

export interface XpRecord {
  chatJid: string
  userJid: string
  xp: number
  updatedAt: number
}
