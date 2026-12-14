# ZirconiumAssistant — System Design

| | |
|---|---|
| **Status** | Draft, approved for implementation |
| **Version** | 3.0 |
| **Last updated** | 2026-12-14 |
| **Stack** | TypeScript, Node.js, Baileys, SQLite, OpenAI-compatible API |

## 1. Overview

ZirconiumAssistant is a WhatsApp assistant built around a **command framework**. Users interact with the bot through prefixed commands (for example `/help` and `/remind`). Artificial intelligence is an **optional supporting capability** (roughly 40% of the product surface): it powers explicit AI commands such as `/ask`, and an opt-in auto-reply mode that can be enabled per chat. The AI never replies on its own unless the chat has enabled that mode.

The primary design goal is a small, predictable, extensible command platform. Adding a feature should mean adding one command module, not modifying the core.

### 1.1 Goals

- A reliable command engine with permissions, cooldowns, rate limiting and timeouts.
- A clean WhatsApp adapter built on Baileys, isolated behind an interface.
- Optional AI features with per-chat memory, personas and token budgeting.
- Multi-chat isolation: every chat has its own settings, memory and history.
- Testability without touching WhatsApp or an AI provider.

### 1.2 Non-goals

- Full conversational AI as the default behavior. AI is opt-in and command-scoped.
- A web dashboard. Administration happens through owner commands in WhatsApp.
- Multi-tenant deployment. One bot instance serves one WhatsApp account.

## 2. Design Principles

1. **Command-first.** Ordinary messages are ignored unless the chat has AI mode enabled.
2. **Explicit AI.** AI is invoked only by commands that declare `needsAi`, or by AI mode. There are no hidden model calls.
3. **Modular commands.** Each command is an isolated module with metadata; the registry discovers them in one place.
4. **Interface boundaries.** WhatsApp, AI and persistence are accessed through interfaces so every layer can be faked in tests.
5. **Safe by default.** Owner allowlist, rate limits, input caps, parameterized SQL, and AI output is never executed as a command.

## 3. Architecture

```
WhatsApp (Baileys)
      │ raw event
      ▼
Adapter layer ── normalize → dedupe → filter → media guard
      │ InternalMessage
      ▼
Router ── parse ──► command? ──► middleware chain ──► Command.run(ctx)
      │                │
      │                └─► AI mode on? ──► AI pipeline ──► reply
      ▼
AI layer (provider, prompt, memory, budget)   Persistence (SQLite repositories)
      │
      ▼
Sender (chunking, typing indicator)
```

The composition root (`src/app.ts`) wires concrete implementations together. Only this file knows about Baileys, the OpenAI SDK and SQLite at the same time.

### 3.1 Interfaces

```ts
interface WhatsAppGateway {
  sendText(jid: string, text: string): Promise<void>
  sendTyping(jid: string): Promise<void>
  onMessage(handler: (msg: InternalMessage) => void): void
  connect(): Promise<void>
  disconnect(): Promise<void>
}

interface AiProvider {
  complete(request: CompletionRequest): Promise<CompletionResult>
}
```

## 4. Repository Layout

```
src/
  index.ts                   # bootstrap and signal handling
  app.ts                     # composition root
  config.ts                  # environment → typed Config (zod)

  whatsapp/
    client.ts                # Baileys socket lifecycle and reconnect
    auth.ts                  # authentication state
    normalizer.ts            # Baileys message → InternalMessage
    sender.ts                # chunked replies, typing indicator
    gateway.ts               # WhatsAppGateway implementation
    types.ts                 # InternalMessage, gateway contract

  pipeline/
    router.ts                # command vs AI vs ignore
    parser.ts                # prefix, command name, args, flags
    context.ts               # CommandContext factory
    queue.ts                 # serial queue per chat
    dedupe.ts                # duplicate message suppression

  commands/
    registry.ts              # command lookup by name and alias
    types.ts                 # Command, CommandContext
    index.ts                 # registration of all commands
    middleware/              # permission, cooldown, rate limit, timeout
    general/                 # help, ping, status, confirm, pending, about...
    utility/                 # reminders, calculator, productivity, lookups
    group/                   # group management and moderation
    fun/                     # games, rank and leaderboard
    media/                   # sticker, QR, audio conversion
    owner/                   # administration and system commands
    ai/                      # ask, reset, summary

  services/                  # reminder and scheduled-message schedulers

  ai/                        # agent loop, provider, tools, memory, pending actions
  db/
    index.ts                 # open database, apply migrations
    migrations/              # versioned SQL migrations
    repositories/            # chats, users, personas, messages, facts, todos...

  core/
    logger.ts                # pino logger
    errors.ts                # error taxonomy
    clock.ts                 # injectable clock
    text.ts                  # chunking and text utilities

test/
  unit/
  fixtures/
```

## 5. Technology Stack

| Concern | Choice | Rationale |
|---|---|---|
| WhatsApp | `@whiskeysockets/baileys` | Selected by the project owner |
| Runtime | Node.js ≥ 22.9, TypeScript strict | `--env-file-if-exists` for `.env` loading |
| Database | SQLite via `better-sqlite3`, WAL mode | Single-file, fast, zero operations |
| AI | `openai` SDK with configurable `baseURL` | Works with OpenAI, OpenRouter, Ollama |
| Validation | `zod` | Environment and command arguments |
| Logging | `pino` | Structured, low-overhead logs |
| Testing | `vitest` | Fast, TypeScript-native |
| Deployment | Docker or systemd | |

## 6. Configuration

All configuration is read from the environment and validated with zod at startup. The process fails fast with an actionable message when configuration is invalid.

```env
NODE_ENV=production
LOG_LEVEL=info

COMMAND_PREFIX=/
WHATSAPP_AUTH_DIR=./data/auth
WHATSAPP_AUTH_METHOD=pairing
WHATSAPP_PHONE_NUMBER=
DATABASE_PATH=./data/zirconium.db
OWNER_JIDS=628xxxxxxxxx

OPENAI_BASE_URL=https://api.openai.com/v1
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4o-mini
DEFAULT_PERSONA=zircon
AI_MODE_DEFAULT=off
MEMORY_WINDOW_TOKENS=4000
SUMMARY_TRIGGER_TOKENS=3000
DAILY_TOKEN_LIMIT=50000
AGENT_MAX_STEPS=10
SEARCH_URL=

RATE_LIMIT_PER_MINUTE=10
MAX_INPUT_CHARS=2000
COMMAND_TIMEOUT_MS=30000
```

Phone numbers in `OWNER_JIDS` are normalized to WhatsApp JIDs (`<number>@s.whatsapp.net`) at load time.

## 7. Domain Model

### 7.1 Internal Message

Every adapter produces a normalized structure; nothing downstream sees Baileys types.

```ts
interface InternalMessage {
  id: string
  chatJid: string
  senderJid: string
  isGroup: boolean
  fromMe: boolean
  text: string | null
  hasMedia: boolean
  mentions: string[]
  quotedId?: string
  quotedSenderJid?: string
  timestamp: number   // epoch milliseconds
  receivedAt: number  // epoch milliseconds
}
```

Adapter rules:

- Ignore status broadcasts, newsletters and system messages.
- Suppress duplicates by message id (bounded LRU set).
- Treat `fromMe` messages as owner-issued commands, but never trigger AI auto-reply for them.
- In groups, commands work normally; AI auto-reply requires mentioning the bot.
- Media-only messages are ignored in the MVP.

## 8. Command Framework

### 8.1 Command Contract

```ts
type CommandCategory = 'general' | 'utility' | 'owner' | 'ai'

interface Command {
  name: string
  aliases?: string[]
  category: CommandCategory
  description: string
  usage?: string
  scope?: Array<'dm' | 'group'>       // default: both
  permission?: 'user' | 'owner'       // default: user
  cooldown?: number                  // seconds, per user
  needsAi?: boolean                  // AI provider is injected only when true
  run(ctx: CommandContext): Promise<void>
}

interface CommandContext {
  message: InternalMessage
  command: Command
  args: string[]
  flags: Record<string, string>
  isOwner: boolean
  chat: ChatRecord
  bot: BotInfo
  reply(text: string): Promise<void>
  db: Repositories
  ai?: AiProvider
  logger: Logger
  now(): number
}
```

### 8.2 Parsing

- The prefix is configurable (`COMMAND_PREFIX`, default `/`).
- Grammar: `/<name> [args...] [--flag value | --flag=value]`.
- Names are case-insensitive; aliases are indexed by the registry.
- Unknown commands are silently ignored to avoid noise in busy chats.

### 8.3 Middleware Chain

Middleware executes in order and stops when a stage rejects:

1. **permission** — rejects owner-only commands from other users.
2. **cooldown** — per user, per command.
3. **rate-limit** — token bucket per user per minute.
4. **timeout** — bounds command execution time.
5. **run** — executes the command and maps errors to user-facing messages.

A **serial queue per chat** prevents overlapping replies in the same conversation.

### 8.5 Interactive replies

The bot can send WhatsApp quick-reply buttons (`WhatsAppActions.sendInteractive`) for the
AI confirmation flow and the `/help` category menu. Rules:

- Every interactive message carries the same information as plain text; the text commands
  (`/confirm`, `/cancel`, `/help <category>`) remain the fallback because phone clients do
  not always render buttons.
- Button ids are opaque tokens (`pa:confirm:<uuid>`, `help:<category>`), never command text.
  Interactive replies are routed to a dedicated handler before command parsing.
- Pending actions bind the id of the interactive message that offered them; a confirmation
  is accepted only for the same chat, sender (either LID or phone identity), action token
  and, when both are known, quoted message id. Actions still expire after five minutes.
- Confirmed actions execute through the same middleware chain as ordinary commands.

### 8.4 Command Catalog

The registry currently contains **93 unique commands** (aliases excluded). `/help` is generated from registry metadata, so the live list always matches the code.

| Category | Commands |
|---|---|
| general | `/help`, `/ping`, `/status`, `/about`, `/uptime`, `/id`, `/plugins`, `/confirm`, `/cancel`, `/pending`, `/clearpending` |
| utility | `/remind`, `/calc`, `/todo`, `/note`, `/bookmark`, `/poll`, `/countdown`, `/age`, `/random`, `/dice`, `/coinflip`, `/uuid`, `/password`, `/base64`, `/hash`, `/time`, `/epoch`, `/unit`, `/reminders`, `/cancelreminder`, `/schedules`, `/cancelschedule`, `/define`, `/github`, `/npm`, `/wiki`, `/weather`, `/currency`, `/lyrics` |
| media | `/sticker`, `/toimg`, `/qr`, `/audio`, `/tovn` |
| fun | `/8ball`, `/quote`, `/joke`, `/trivia`, `/ship`, `/rate`, `/rank`, `/leaderboard` |
| group | `/groupinfo`, `/admins`, `/participants`, `/tagall`, `/kick`, `/addmember`, `/promote`, `/demote`, `/mute`, `/unmute`, `/groupname`, `/groupdesc`, `/grouplink`, `/revoke`, `/warn`, `/warnings`, `/resetwarn` |
| ai | `/ask`, `/reset`, `/summary` |
| owner | `/ai`, `/model`, `/persona`, `/stats`, `/broadcast`, `/reload`, `/usage`, `/settings`, `/chats`, `/users`, `/backup`, `/export`, `/enable`, `/disable`, `/restart`, `/block`, `/unblock`, `/join`, `/leave`, `/logs` |

Commands may be disabled at runtime by the owner (`/disable`), checked by the router before dispatch. Group commands require group scope and the relevant admin rights.

## 9. AI Subsystem (40%) — Agentic

- **Invocation:** only from commands declaring `needsAi`, or when `ai_mode` is enabled for the chat. In groups, plain messages trigger it when the bot is mentioned, called by name, or quoted.
- **Architecture:** a tool-calling agent loop (`src/ai/agent.ts`) instead of a single completion. The model may call tools for up to `AGENT_MAX_STEPS` (default 10) iterations, receiving each tool result before deciding the next step.
- **Provider:** OpenAI-compatible chat completions with native function calling; `baseURL`, key and model are configurable.
- **Tools:**
  - `calculate` — safe arithmetic evaluator.
  - `current_time` — server clock.
  - `set_reminder`, `list_reminders`, `cancel_reminder` — manage reminders in the current chat (cancellation requires confirmation).
  - `schedule_message` — sends a message to the current chat after a delay.
  - `remember_fact`, `recall_facts`, `forget_fact` — durable per-chat facts, injected into the prompt (forgetting requires confirmation).
  - `search_memory` — searches earlier AI messages in the chat.
  - `chat_info`, `usage_today` — chat settings, pending reminders, token usage and remaining budget.
  - `group_info` — group subject, description and member count.
  - `persona_info` — list or show personas (owner only).
  - `run_command` — runs a bot command on behalf of the sender, honoring owner permissions; agent-invoking commands (`/ask`, `/confirm`, `/cancel`) are blocked.
  - `fetch_url` — reads a public http(s) page as text (SSRF guards, size limit).
  - `web_search`, `research_web` — only when `SEARCH_URL` (SearXNG-compatible JSON endpoint) is configured.
- **Confirmation:** tools that change state destructively (commands marked `risk: 'confirm'`, e.g. `/broadcast`, `/reload`, `/reset`, `/persona`) are not executed by the agent. A pending action is stored per chat and sender, and the user must reply `/confirm` or `/cancel` (or tap the Confirm/Cancel buttons when the client renders them). Actions expire after five minutes.
- **Prompt construction:** system persona + agent instructions + rolling summary + recent message window.
- **Memory:**
  - The window is bounded by a token budget (default 4000).
  - When the budget is exceeded, older messages are summarized into a single rolling summary and compacted from the message log.
  - `/reset` clears both window and summary for the chat.
- **Budget guard:** per-user daily token limit, re-checked on every agent step; requests over the limit are rejected with a clear message.
- **Usage accounting:** prompt and completion tokens of every model call are recorded for `/stats`.
- **Safety:** model output and tool results are plain text; they are never parsed as commands. The loop is bounded by step and token limits.

## 10. Persistence

SQLite in WAL mode with versioned, transactional migrations.

| Table | Columns |
|---|---|
| `chats` | jid PK, type, name, ai_mode, persona_id, model, timestamps |
| `users` | jid PK, name, timestamps |
| `personas` | id PK, name UNIQUE, system_prompt, created_at |
| `messages` | id PK, chat_jid FK, role, content, tokens, created_at |
| `summaries` | chat_jid PK/FK, summary, up_to_message_id, updated_at |
| `reminders` | id PK, chat_jid, sender_jid, message, due_at, sent_at |
| `usage_log` | id PK, chat_jid, sender_jid, model, prompt_tokens, completion_tokens, created_at |
| `facts` | id PK, chat_jid, content, created_at |
| `scheduled_messages` | id PK, chat_jid, sender_jid, message, due_at, sent_at |
| `todos` | id PK, chat_jid, sender_jid, content, done, created_at, done_at |
| `notes` | id PK, chat_jid, sender_jid, title, content, created_at |
| `bookmarks` | id PK, chat_jid, sender_jid, content, created_at |
| `command_state` | command PK, enabled, updated_at |
| `group_settings` | chat_jid + key PK, value, updated_at |
| `warnings` | id PK, chat_jid, user_jid, reason, created_at |
| `xp` | chat_jid + user_jid PK, xp, updated_at |
| `settings` | key PK, value |
| `migrations` | version PK, name, applied_at |

Indexes: `messages(chat_jid, created_at)`, `reminders(due_at)`.

Repositories expose typed records and hide SQL from the rest of the application.

## 11. Security

- Owner allowlist from the environment; owner commands are inaccessible to other users.
- Per-user rate limits and per-command cooldowns.
- Input length caps and (later) media size limits.
- API keys are never logged.
- No `eval`; arithmetic uses a dedicated parser.
- All SQL is parameterized.
- Baileys auth files are written with restrictive permissions and `data/` is gitignored.

## 12. Observability and Error Handling

- Structured logs (`pino`) with `chatJid`, `command`, duration and error context.
- Error taxonomy: `ConfigError`, `CommandError` (safe to show), `ProviderError` (retryable), `RateLimitError`, `DbError`.
- `/status` and `/stats` act as in-chat health checks.
- Graceful shutdown closes the socket, flushes the database and exits.

## 13. Testing Strategy

- **Unit:** parser, registry, middleware, prompt builder, memory window, text chunking.
- **Integration:** fake WhatsApp gateway, fake AI provider, in-memory SQLite; feed synthetic messages and assert replies.
- No real WhatsApp or AI connections in CI.
- Every command ships with at least one test.

## 14. Deployment

- Multi-stage `Dockerfile` plus `docker-compose` with a `./data` volume.
- Alternatively, a systemd unit.
- One QR scan on first run; the session persists in `WHATSAPP_AUTH_DIR`.
- Regular backups of the SQLite file.

## 15. Roadmap

| Phase | Deliverables |
|---|---|
| 1. Foundation | Bootstrap, config, logger, database, migrations, repositories, error taxonomy |
| 2. WhatsApp | Connection and QR, normalizer, sender, reconnect with backoff |
| 3. Command framework | Parser, registry, middleware, serial queue, `/help`, `/ping`, `/status` |
| 4. Utility and owner commands | Reminders, calculator, AI-mode toggle, personas |
| 5. AI subsystem | Agent loop with tools, `/ask`, memory, summaries, budget guard, confirmations |
| 6. Hardening | Test coverage, rate limits, Docker, documentation |

## 16. Risks and Mitigations

| Risk | Mitigation |
|---|---|
| Baileys is an unofficial client; account bans are possible | Conservative usage, no bulk messaging |
| AI costs grow unexpectedly | AI off by default, budget guard, usage accounting |
| SQLite contention | WAL mode, serial queue per chat |
| Auth session leakage | Restrictive file permissions, `data/` never committed |

## 17. Decisions

| Topic | Decision |
|---|---|
| Command prefix | `/` by default, configurable |
| Group support | Supported by the adapter from phase 2; AI requires a mention |
| Bot language | English user-facing strings; localization deferred |
| AI scope | Commands only, plus opt-in auto-reply mode |
| AI architecture | Agentic tool-calling loop (max 10 steps), replacing single-shot completion |
| WhatsApp authentication | Pairing code by default; QR via `WHATSAPP_AUTH_METHOD=qr` |
| Interactive messages | Native flow quick replies with text fallback; button ids are opaque and never parsed as commands |
| Database | SQLite via better-sqlite3 |
