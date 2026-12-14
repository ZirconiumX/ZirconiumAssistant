import type { DatabaseHandle } from '../types.js'
import { ChatRepository } from './chats.js'
import { CommandStateRepository, GroupSettingsRepository, WarningRepository, XpRepository } from './admin.js'
import { BookmarkRepository, NoteRepository, TodoRepository } from './productivity.js'
import { FactRepository } from './facts.js'
import { MessageRepository } from './messages.js'
import { PersonaRepository } from './personas.js'
import { ReminderRepository } from './reminders.js'
import { ScheduledMessageRepository } from './scheduled-messages.js'
import { SettingsRepository } from './settings.js'
import { SummaryRepository } from './summaries.js'
import { UsageRepository } from './usage.js'
import { UserRepository } from './users.js'

export interface Repositories {
  chats: ChatRepository
  users: UserRepository
  settings: SettingsRepository
  personas: PersonaRepository
  reminders: ReminderRepository
  messages: MessageRepository
  summaries: SummaryRepository
  usage: UsageRepository
  facts: FactRepository
  scheduledMessages: ScheduledMessageRepository
  todos: TodoRepository
  notes: NoteRepository
  bookmarks: BookmarkRepository
  commandState: CommandStateRepository
  groupSettings: GroupSettingsRepository
  warnings: WarningRepository
  xp: XpRepository
}

export function createRepositories(db: DatabaseHandle): Repositories {
  return {
    chats: new ChatRepository(db),
    users: new UserRepository(db),
    settings: new SettingsRepository(db),
    personas: new PersonaRepository(db),
    reminders: new ReminderRepository(db),
    messages: new MessageRepository(db),
    summaries: new SummaryRepository(db),
    usage: new UsageRepository(db),
    facts: new FactRepository(db),
    scheduledMessages: new ScheduledMessageRepository(db),
    todos: new TodoRepository(db),
    notes: new NoteRepository(db),
    bookmarks: new BookmarkRepository(db),
    commandState: new CommandStateRepository(db),
    groupSettings: new GroupSettingsRepository(db),
    warnings: new WarningRepository(db),
    xp: new XpRepository(db),
  }
}
