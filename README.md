# ZirconiumAssistant

A command-first WhatsApp assistant with optional AI support. Built with TypeScript, [Baileys](https://github.com/WhiskeySockets/Baileys) and SQLite.

Commands are the core of the product. AI is an opt-in capability (approximately 40% of the surface): it powers explicit AI commands and an optional auto-reply mode that is enabled per chat.

## Features

- Extensible command framework with permissions, cooldowns, rate limiting and timeouts
- WhatsApp adapter with pairing code or QR linking, and automatic reconnect (exponential backoff)
- Per-chat serial queues so replies never overlap
- SQLite persistence with versioned migrations
- Structured logging with pino
- Owner-only administration commands
- Group management (members, admins, mute, invite links, warnings) with permission checks
- Productivity commands (todos, notes, bookmarks, polls) and media utilities (stickers, QR, audio)
- Web lookups: dictionary, GitHub, npm, Wikipedia, weather, currency, lyrics
- Fun and engagement commands with XP, ranks and a leaderboard
- Agentic AI (OpenAI-compatible tool calling) with calculator, time, reminders, durable facts, conversation memory search, chat/group info, bot-command execution and web search/fetch/research tools
- Confirmation flow for destructive agent actions (`/confirm`, `/cancel`), with interactive Confirm/Cancel buttons where supported
- Optional AI replies with personas, per-chat memory and rolling summaries
- Opt-in AI auto-reply mode per chat, with a daily token budget
- Interactive quick-reply menus (`/help`) with plain-text fallback

## Commands

**93 commands** are registered (aliases not counted). Send `/help` in chat for the live list, or `/help <command>` for details.

| Category | Highlights |
|---|---|
| General | `/help`, `/ping`, `/status`, `/about`, `/id`, `/plugins`, `/confirm`, `/cancel`, `/pending` |
| Utility | `/remind`, `/calc`, `/todo`, `/note`, `/poll`, `/hash`, `/base64`, `/unit`, `/random`, `/reminders`, `/wiki`, `/weather`, `/currency`, `/lyrics`, ... |
| Media | `/sticker`, `/toimg`, `/qr`, `/audio`, `/tovn` |
| Fun | `/8ball`, `/quote`, `/joke`, `/trivia`, `/ship`, `/rate`, `/rank`, `/leaderboard` |
| Group | `/groupinfo`, `/kick`, `/promote`, `/demote`, `/mute`, `/tagall`, `/warn`, `/grouplink`, ... |
| AI | `/ask`, `/reset`, `/summary` |
| Owner | `/ai`, `/model`, `/persona`, `/stats`, `/broadcast`, `/reload`, `/backup`, `/enable`, `/disable`, `/restart`, `/block`, `/join`, `/leave`, ... |

> Owner-only commands require your number to be listed in `OWNER_JIDS`. Group commands require the bot (and often the sender) to be a group admin.

## Quick Start

Requirements: Node.js 22.9+.

```bash
npm install
cp .env.example .env   # set WHATSAPP_PHONE_NUMBER and OWNER_JIDS
npm run dev
```

The npm scripts load `.env` automatically when it exists (`--env-file-if-exists`), so no manual `export` is needed.

By default the bot links using a **pairing code**: set `WHATSAPP_PHONE_NUMBER` (digits only, country code included) in `.env`, start the bot, then enter the 8-digit code in WhatsApp under **Linked devices → Link with phone number**.

To use a QR code instead, set `WHATSAPP_AUTH_METHOD=qr` and scan the QR shown in the terminal. The session is stored in `data/auth` and reused on the next start.

## Deployment with Docker

```bash
cp .env.example .env
mkdir -p data && sudo chown -R 1000:1000 data   # the container runs as a non-root user
docker compose up -d --build
docker compose logs -f   # scan the QR code on first run
```

The `data/` directory holds the WhatsApp session and the SQLite database, and is mounted into the container. Without Docker, run `npm run build && npm start` under a process manager such as systemd.

## Configuration

All settings are environment variables, validated at startup (see `.env.example`):

| Variable | Default | Description |
|---|---|---|
| `COMMAND_PREFIX` | `/` | Prefix for commands |
| `OWNER_JIDS` | empty | Comma-separated owner numbers or JIDs |
| `WHATSAPP_AUTH_DIR` | `./data/auth` | Baileys session directory |
| `WHATSAPP_AUTH_METHOD` | `pairing` | `pairing` or `qr` |
| `WHATSAPP_PHONE_NUMBER` | empty | Digits with country code; required for pairing |
| `DATABASE_PATH` | `./data/zirconium.db` | SQLite database file |
| `RATE_LIMIT_PER_MINUTE` | `10` | Commands per user per minute |
| `MAX_INPUT_CHARS` | `2000` | Maximum command input length |
| `COMMAND_TIMEOUT_MS` | `30000` | Command execution timeout |
| `OPENAI_BASE_URL` | `https://api.openai.com/v1` | OpenAI-compatible endpoint |
| `OPENAI_API_KEY` | empty | Enables AI commands when set |
| `OPENAI_MODEL` | `gpt-4o-mini` | Default AI model |
| `DEFAULT_PERSONA` | `zircon` | Persona used when a chat has none |
| `AI_MODE_DEFAULT` | `off` | AI auto-reply default for new chats |
| `MEMORY_WINDOW_TOKENS` | `4000` | Context window budget |
| `SUMMARY_TRIGGER_TOKENS` | `3000` | When to compress history into a summary |
| `DAILY_TOKEN_LIMIT` | `50000` | Per-user daily AI token budget |
| `AGENT_MAX_STEPS` | `10` | Maximum tool-calling iterations per message |
| `SEARCH_URL` | empty | SearXNG-compatible JSON endpoint for web search |
| `LOG_LEVEL` | `info` | pino log level |

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Run from TypeScript sources |
| `npm run watch` | Run with file watching |
| `npm run build` | Compile to `dist/` |
| `npm start` | Run the compiled build |
| `npm run typecheck` | Type-check sources and tests |
| `npm test` | Run the test suite |

## Project Structure

```
src/
  whatsapp/   Baileys adapter: socket lifecycle, normalization, sending
  pipeline/   Command parsing, routing, per-chat queue, deduplication
  commands/   Command contracts, registry, middleware, command modules
  services/   Background jobs (reminder and scheduled-message schedulers)
  db/         SQLite setup, migrations and repositories
  ai/         Agent loop, provider, tools, memory, facts and pending actions
  core/       Logging, errors, clock, text, duration, calculator and JID utilities
test/         Unit and integration tests (no real WhatsApp or AI calls)
docs/         Design documentation
```

The full design is documented in [`docs/design.md`](docs/design.md).

## Roadmap

1. ✅ Foundation: configuration, logging, database, migrations
2. ✅ WhatsApp adapter: QR pairing, normalization, reconnect
3. ✅ Command framework: parser, registry, middleware, `/help`, `/ping`, `/status`
4. ✅ Utility and owner commands: reminders (with scheduler), calculator, AI mode toggle, personas
5. ✅ AI subsystem: agentic tool calling, `/ask`, memory, summaries, token budget, auto-reply mode
6. ✅ Hardening: broader test coverage, Docker deployment, documentation
7. ✅ Expanded command catalog: 93 commands across general, utility, media, fun, group, AI and owner categories

## License

See [LICENSE](LICENSE).
