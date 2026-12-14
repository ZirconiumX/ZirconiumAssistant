import { afterEach, describe, expect, it, vi } from 'vitest'
import { createAgentTools } from '../../src/ai/tools/index.js'
import type { AgentTool, AgentToolContext } from '../../src/ai/tools/types.js'
import { pingCommand } from '../../src/commands/general/ping.js'
import { createRegistry } from '../../src/commands/registry.js'
import { loadConfig } from '../../src/config.js'
import { createFixedClock } from '../../src/core/clock.js'
import { silentLogger } from '../../src/core/logger.js'
import { openDatabase } from '../../src/db/index.js'
import { createRepositories } from '../../src/db/repositories/index.js'
import { makeMessage } from '../fixtures/context.js'

function setup(env: NodeJS.ProcessEnv = {}) {
  const db = openDatabase(':memory:', silentLogger())
  const repos = createRepositories(db)
  const clock = createFixedClock(1_000_000)
  const config = loadConfig({ WHATSAPP_AUTH_METHOD: 'qr', ...env })
  const registry = createRegistry([pingCommand])
  const tools = createAgentTools({ repos, clock, config, logger: silentLogger(), registry })
  const chat = repos.chats.getOrCreate('chat@s.whatsapp.net', 'group', clock.now())
  const ctx: AgentToolContext = {
    chat,
    senderJid: 'user@s.whatsapp.net',
    isOwner: false,
    message: makeMessage({ chatJid: chat.jid, isGroup: true }),
    invokeCommand: async () => 'command output',
    getGroupInfo: async () => ({
      subject: 'Test Group',
      description: 'A group',
      participants: [
        { id: '628000@s.whatsapp.net', admin: 'admin' },
        { id: '628111@s.whatsapp.net', admin: null },
      ],
      announce: false,
    }),
  }
  return { db, repos, clock, config, tools, ctx, chat }
}

function tool(tools: AgentTool[], name: string): AgentTool {
  const found = tools.find((candidate) => candidate.name === name)
  if (!found) throw new Error(`tool ${name} not found`)
  return found
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('reminder tools', () => {
  it('lists and cancels pending reminders after confirmation', async () => {
    const { tools, ctx, repos, db } = setup()
    repos.reminders.create(ctx.chat.jid, ctx.senderJid, 'buy milk', 2_000_000)

    const listed = await tool(tools, 'list_reminders').run({}, ctx)
    expect(listed.status).toBe('ok')
    if (listed.status === 'ok') expect(listed.result).toContain('buy milk')

    const cancelled = await tool(tools, 'cancel_reminder').run({ id: 1 }, ctx)
    expect(cancelled.status).toBe('confirm')
    if (cancelled.status === 'confirm') {
      expect(await cancelled.execute()).toContain('cancelled')
    }
    expect(repos.reminders.countPending()).toBe(0)
    db.close()
  })
})

describe('schedule_message tool', () => {
  it('stores a scheduled message', async () => {
    const { tools, ctx, repos, db } = setup()
    const outcome = await tool(tools, 'schedule_message').run({ duration: '10m', text: 'later' }, ctx)
    expect(outcome.status).toBe('ok')
    expect(repos.scheduledMessages.countPending()).toBe(1)
    db.close()
  })
})

describe('fact tools', () => {
  it('remembers, recalls and forgets facts', async () => {
    const { tools, ctx, repos, db } = setup()

    const remembered = await tool(tools, 'remember_fact').run(
      { content: 'User prefers short answers' },
      ctx,
    )
    expect(remembered.status).toBe('ok')
    expect(repos.facts.count(ctx.chat.jid)).toBe(1)

    const recalled = await tool(tools, 'recall_facts').run({ query: 'short' }, ctx)
    expect(recalled.status).toBe('ok')
    if (recalled.status === 'ok') expect(recalled.result).toContain('short answers')

    const forgotten = await tool(tools, 'forget_fact').run({ id: 1 }, ctx)
    expect(forgotten.status).toBe('confirm')
    if (forgotten.status === 'confirm') await forgotten.execute()
    expect(repos.facts.count(ctx.chat.jid)).toBe(0)
    db.close()
  })

  it('does not store duplicates', async () => {
    const { tools, ctx, repos, db } = setup()
    await tool(tools, 'remember_fact').run({ content: 'same fact' }, ctx)
    const second = await tool(tools, 'remember_fact').run({ content: 'same fact' }, ctx)
    expect(second.status).toBe('ok')
    if (second.status === 'ok') expect(second.result).toContain('Already')
    expect(repos.facts.count(ctx.chat.jid)).toBe(1)
    db.close()
  })
})

describe('info tools', () => {
  it('reports chat information', async () => {
    const { tools, ctx, db } = setup()
    const outcome = await tool(tools, 'chat_info').run({}, ctx)
    expect(outcome.status).toBe('ok')
    if (outcome.status === 'ok') {
      expect(outcome.result).toContain('AI mode')
      expect(outcome.result).toContain('Pending reminders')
    }
    db.close()
  })

  it('reports token usage for today', async () => {
    const { tools, ctx, repos, db } = setup()
    repos.usage.record(ctx.chat.jid, ctx.senderJid, 'model', 10, 5, ctx.chat.createdAt)
    const outcome = await tool(tools, 'usage_today').run({}, ctx)
    expect(outcome.status).toBe('ok')
    if (outcome.status === 'ok') expect(outcome.result).toContain('Tokens used today: 15')
    db.close()
  })

  it('reports group metadata when available', async () => {
    const { tools, ctx, db } = setup()
    const outcome = await tool(tools, 'group_info').run({}, ctx)
    expect(outcome.status).toBe('ok')
    if (outcome.status === 'ok') expect(outcome.result).toContain('Test Group')
    db.close()
  })

  it('restricts persona details to the owner', async () => {
    const { tools, ctx, repos, db } = setup()
    repos.personas.create('tutor', 'You are a tutor.', 0)

    const denied = await tool(tools, 'persona_info').run({}, ctx)
    expect(denied.status).toBe('error')

    ctx.isOwner = true
    const listed = await tool(tools, 'persona_info').run({}, ctx)
    expect(listed.status).toBe('ok')
    if (listed.status === 'ok') expect(listed.result).toContain('tutor')

    const shown = await tool(tools, 'persona_info').run({ name: 'tutor' }, ctx)
    expect(shown.status).toBe('ok')
    if (shown.status === 'ok') expect(shown.result).toContain('You are a tutor.')
    db.close()
  })
})

describe('fetch_url tool', () => {
  it('fetches and converts HTML to text', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response('<html><body><h1>Hello</h1><script>bad()</script></body></html>', {
            status: 200,
            headers: { 'content-type': 'text/html' },
          }),
      ),
    )
    const { tools, ctx, db } = setup()

    const outcome = await tool(tools, 'fetch_url').run({ url: 'https://example.com/page' }, ctx)

    expect(outcome.status).toBe('ok')
    if (outcome.status === 'ok') {
      expect(outcome.result).toContain('Hello')
      expect(outcome.result).not.toContain('bad()')
    }
    db.close()
  })

  it('rejects local URLs', async () => {
    const { tools, ctx, db } = setup()
    const outcome = await tool(tools, 'fetch_url').run({ url: 'http://localhost:8080/secret' }, ctx)
    expect(outcome.status).toBe('error')
    if (outcome.status === 'error') expect(outcome.result).toContain('local')
    db.close()
  })
})

describe('research_web tool', () => {
  it('combines search results with page excerpts', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: unknown) => {
        const url = String(input)
        if (url.includes('format=json')) {
          return new Response(
            JSON.stringify({
              results: [{ title: 'Zirconium', url: 'https://example.com/z', content: 'A metal.' }],
            }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          )
        }
        return new Response('<html><body>Zirconium is a chemical element.</body></html>', {
          status: 200,
          headers: { 'content-type': 'text/html' },
        })
      }),
    )
    const { tools, ctx, db } = setup({ SEARCH_URL: 'https://search.example' })

    const outcome = await tool(tools, 'research_web').run({ query: 'zirconium' }, ctx)

    expect(outcome.status).toBe('ok')
    if (outcome.status === 'ok') {
      expect(outcome.result).toContain('Zirconium')
      expect(outcome.result).toContain('https://example.com/z')
      expect(outcome.result).toContain('chemical element')
    }
    db.close()
  })
})
