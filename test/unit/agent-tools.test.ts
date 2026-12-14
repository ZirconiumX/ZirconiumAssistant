import { afterEach, describe, expect, it, vi } from 'vitest'
import { createAgentTools } from '../../src/ai/tools/index.js'
import type { AgentTool, AgentToolContext } from '../../src/ai/tools/types.js'
import { askCommand } from '../../src/commands/ai/ask.js'
import { pingCommand } from '../../src/commands/general/ping.js'
import { broadcastCommand } from '../../src/commands/owner/broadcast.js'
import { createRegistry } from '../../src/commands/registry.js'
import { loadConfig } from '../../src/config.js'
import { createFixedClock } from '../../src/core/clock.js'
import { AppError } from '../../src/core/errors.js'
import { silentLogger } from '../../src/core/logger.js'
import { openDatabase } from '../../src/db/index.js'
import { createRepositories } from '../../src/db/repositories/index.js'
import { makeCommand, makeMessage } from '../fixtures/context.js'

function setup(env: NodeJS.ProcessEnv = {}) {
  const db = openDatabase(':memory:', silentLogger())
  const repos = createRepositories(db)
  const clock = createFixedClock(1000)
  const config = loadConfig({ WHATSAPP_AUTH_METHOD: 'qr', ...env })
  const registry = createRegistry([
    pingCommand,
    broadcastCommand,
    askCommand,
    makeCommand({ name: 'owner-only', category: 'owner', permission: 'owner' }),
  ])
  const invoked: Array<{ name: string; args: string[] }> = []
  const tools = createAgentTools({ repos, clock, config, logger: silentLogger(), registry })
  const chat = repos.chats.getOrCreate('chat@s.whatsapp.net', 'dm', clock.now())
  const ctx: AgentToolContext = {
    chat,
    senderJid: 'user@s.whatsapp.net',
    isOwner: false,
    message: makeMessage({ chatJid: chat.jid }),
    invokeCommand: async (name, args) => {
      invoked.push({ name, args })
      return `output of ${name}`
    },
  }
  return { db, repos, tools, ctx, invoked, chat }
}

function tool(tools: AgentTool[], name: string): AgentTool {
  const found = tools.find((candidate) => candidate.name === name)
  if (!found) throw new Error(`tool ${name} not found`)
  return found
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('calculate tool', () => {
  it('evaluates expressions', async () => {
    const { tools, ctx, db } = setup()
    const outcome = await tool(tools, 'calculate').run({ expression: '2 + 2' }, ctx)
    expect(outcome).toEqual({ status: 'ok', result: '2 + 2 = 4' })
    db.close()
  })

  it('reports invalid expressions', async () => {
    const { tools, ctx, db } = setup()
    const outcome = await tool(tools, 'calculate').run({ expression: '1 +' }, ctx)
    expect(outcome.status).toBe('error')
    db.close()
  })
})

describe('current_time tool', () => {
  it('returns the clock time', async () => {
    const { tools, ctx, db } = setup()
    const outcome = await tool(tools, 'current_time').run({}, ctx)
    expect(outcome.status).toBe('ok')
    if (outcome.status === 'ok') expect(outcome.result).toContain('1970')
    db.close()
  })
})

describe('set_reminder tool', () => {
  it('creates a reminder for the chat', async () => {
    const { tools, ctx, repos, db } = setup()
    const outcome = await tool(tools, 'set_reminder').run({ duration: '10m', text: 'buy milk' }, ctx)
    expect(outcome.status).toBe('ok')
    expect(repos.reminders.countPending()).toBe(1)
    db.close()
  })

  it('rejects invalid durations', async () => {
    const { tools, ctx, db } = setup()
    const outcome = await tool(tools, 'set_reminder').run({ duration: 'soon', text: 'x' }, ctx)
    expect(outcome.status).toBe('error')
    db.close()
  })
})

describe('search_memory tool', () => {
  it('finds earlier messages in the chat', async () => {
    const { tools, ctx, repos, chat, db } = setup()
    repos.messages.add('m1', chat.jid, 'user', 'we discussed zirconium yesterday', 0, 1000)
    const outcome = await tool(tools, 'search_memory').run({ query: 'zirconium' }, ctx)
    expect(outcome.status).toBe('ok')
    if (outcome.status === 'ok') expect(outcome.result).toContain('zirconium')
    db.close()
  })
})

describe('run_command tool', () => {
  it('runs safe commands through the invoker', async () => {
    const { tools, ctx, invoked, db } = setup()
    const outcome = await tool(tools, 'run_command').run({ command: 'ping' }, ctx)
    expect(outcome).toEqual({ status: 'ok', result: 'output of ping' })
    expect(invoked).toEqual([{ name: 'ping', args: [] }])
    db.close()
  })

  it('rejects owner commands for non-owners', async () => {
    const { tools, ctx, db } = setup()
    const outcome = await tool(tools, 'run_command').run({ command: 'owner-only' }, ctx)
    expect(outcome.status).toBe('error')
    db.close()
  })

  it('asks for confirmation before destructive commands', async () => {
    const { tools, ctx, invoked, db } = setup()
    ctx.isOwner = true
    const outcome = await tool(tools, 'run_command').run(
      { command: 'broadcast', args: ['hello'] },
      ctx,
    )
    expect(outcome.status).toBe('confirm')
    expect(invoked).toEqual([])
    if (outcome.status === 'confirm') {
      expect(outcome.description).toBe('/broadcast hello')
      await outcome.execute()
      expect(invoked).toEqual([{ name: 'broadcast', args: ['hello'] }])
    }
    db.close()
  })

  it('blocks agent-invoking commands', async () => {
    const { tools, ctx, db } = setup()
    const outcome = await tool(tools, 'run_command').run({ command: 'ask', args: ['hi'] }, ctx)
    expect(outcome.status).toBe('error')
    db.close()
  })

  it('returns a tool error instead of failing the whole agent when a command throws', async () => {
    const { tools, ctx, db } = setup()
    ctx.invokeCommand = async () => {
      throw new AppError('COMMAND_FAILED', 'boom', { userMessage: 'WhatsApp refused the action.' })
    }

    const outcome = await tool(tools, 'run_command').run({ command: 'ping' }, ctx)

    expect(outcome).toEqual({ status: 'error', result: 'WhatsApp refused the action.' })
    db.close()
  })
})

describe('web_search tool', () => {
  it('is only available when SEARCH_URL is configured', () => {
    const withoutSearch = setup()
    expect(withoutSearch.tools.some((candidate) => candidate.name === 'web_search')).toBe(false)
    withoutSearch.db.close()
  })

  it('queries the configured search endpoint and formats results', async () => {
    const fetchMock = vi.fn(async (_input: unknown) =>
      new Response(
        JSON.stringify({
          results: [{ title: 'Zirconium', url: 'https://example.com', content: 'A metal.' }],
        }),
        { status: 200 },
      ),
    )
    vi.stubGlobal('fetch', fetchMock)

    const { tools, ctx, db } = setup({ SEARCH_URL: 'https://search.example' })
    const outcome = await tool(tools, 'web_search').run({ query: 'zirconium' }, ctx)

    expect(outcome.status).toBe('ok')
    if (outcome.status === 'ok') expect(outcome.result).toContain('Zirconium')

    const requested = fetchMock.mock.calls[0]?.[0] as URL
    expect(requested.searchParams.get('q')).toBe('zirconium')
    expect(requested.searchParams.get('format')).toBe('json')
    db.close()
  })
})
