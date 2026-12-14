import { describe, expect, it } from 'vitest'
import { loadConfig } from '../../src/config.js'
import { aboutCommand } from '../../src/commands/general/about.js'
import { uptimeCommand } from '../../src/commands/general/uptime.js'
import { idCommand } from '../../src/commands/general/id.js'
import { pluginsCommand } from '../../src/commands/general/plugins.js'
import { randomCommand } from '../../src/commands/utility/random.js'
import { diceCommand } from '../../src/commands/utility/dice.js'
import { coinflipCommand } from '../../src/commands/utility/coinflip.js'
import { uuidCommand } from '../../src/commands/utility/uuid.js'
import { passwordCommand } from '../../src/commands/utility/password.js'
import { base64Command } from '../../src/commands/utility/base64.js'
import { hashCommand } from '../../src/commands/utility/hash.js'
import { timeCommand } from '../../src/commands/utility/time.js'
import { epochCommand } from '../../src/commands/utility/epoch.js'
import { unitCommand } from '../../src/commands/utility/unit.js'
import { remindersCommand } from '../../src/commands/utility/reminders.js'
import { cancelReminderCommand } from '../../src/commands/utility/cancelreminder.js'
import { schedulesCommand } from '../../src/commands/utility/schedules.js'
import { cancelScheduleCommand } from '../../src/commands/utility/cancelschedule.js'
import { usageCommand } from '../../src/commands/owner/usage.js'
import { settingsCommand } from '../../src/commands/owner/settings.js'
import { createContextHarness, makeCommand } from '../fixtures/context.js'

describe('/about', () => {
  it('shows the bot name, version, description and repo', async () => {
    const { ctx, replies } = createContextHarness({ command: aboutCommand })
    await aboutCommand.run(ctx)

    expect(replies[0]).toContain('TestBot')
    expect(replies[0]).toContain('v0.0.0')
    expect(replies[0]).toContain('https://github.com/ZirconiumX/ZirconiumAssistant')
  })
})

describe('/uptime', () => {
  it('formats the time since the bot started', async () => {
    const { ctx, replies } = createContextHarness({ command: uptimeCommand, clockStart: 1000 })
    await uptimeCommand.run(ctx)

    // bot.startedAt is clockStart - 1000 = 0, now = 1000.
    expect(replies[0]).toBe('Uptime: 1s')
  })
})

describe('/id', () => {
  it('reports the chat and sender JIDs', async () => {
    const { ctx, replies } = createContextHarness({
      command: idCommand,
      message: { chatJid: 'group@g.us', senderJid: 'user@s.whatsapp.net' },
    })
    await idCommand.run(ctx)

    expect(replies[0]).toContain('group@g.us')
    expect(replies[0]).toContain('user@s.whatsapp.net')
  })
})

describe('/plugins', () => {
  const ping = makeCommand({ name: 'ping' })
  const secret = makeCommand({ name: 'secret', category: 'owner', permission: 'owner' })

  it('lists commands and hides owner commands from regular users', async () => {
    const { ctx, replies } = createContextHarness({
      command: pluginsCommand,
      commands: [pluginsCommand, ping, secret],
    })
    await pluginsCommand.run(ctx)

    expect(replies[0]).toContain('/ping')
    expect(replies[0]).not.toContain('/secret')
    expect(replies[0]).toContain('(2)')
  })

  it('shows owner commands to owners', async () => {
    const { ctx, replies } = createContextHarness({
      command: pluginsCommand,
      commands: [pluginsCommand, ping, secret],
      isOwner: true,
    })
    await pluginsCommand.run(ctx)

    expect(replies[0]).toContain('/secret')
    expect(replies[0]).toContain('(3)')
  })
})

describe('/random', () => {
  it('defaults to 1..100', async () => {
    const { ctx, replies } = createContextHarness({ command: randomCommand })
    await randomCommand.run(ctx)

    const match = /Random: \*(\d+)\* \(1-100\)/.exec(replies[0] ?? '')
    expect(match).not.toBeNull()
    const value = Number(match?.[1])
    expect(value).toBeGreaterThanOrEqual(1)
    expect(value).toBeLessThanOrEqual(100)
  })

  it('respects an explicit range', async () => {
    const { ctx, replies } = createContextHarness({ command: randomCommand, args: ['5', '5'] })
    await randomCommand.run(ctx)

    expect(replies[0]).toBe('Random: *5* (5-5)')
  })

  it('rejects a reversed range', async () => {
    const { ctx, replies } = createContextHarness({ command: randomCommand, args: ['10', '1'] })
    await randomCommand.run(ctx)

    expect(replies[0]).toContain('Invalid range')
  })

  it('rejects non-integer arguments', async () => {
    const { ctx, replies } = createContextHarness({ command: randomCommand, args: ['1.5'] })
    await randomCommand.run(ctx)

    expect(replies[0]).toContain('Usage')
  })
})

describe('/dice', () => {
  it('rolls a d6 by default', async () => {
    const { ctx, replies } = createContextHarness({ command: diceCommand })
    await diceCommand.run(ctx)

    const match = /d6: \*(\d+)\*/.exec(replies[0] ?? '')
    expect(match).not.toBeNull()
    const roll = Number(match?.[1])
    expect(roll).toBeGreaterThanOrEqual(1)
    expect(roll).toBeLessThanOrEqual(6)
  })

  it('accepts a custom number of sides', async () => {
    const { ctx, replies } = createContextHarness({ command: diceCommand, args: ['20'] })
    await diceCommand.run(ctx)

    expect(replies[0]).toMatch(/d20: \*\d+\*/)
  })

  it('rejects too many sides', async () => {
    const { ctx, replies } = createContextHarness({ command: diceCommand, args: ['1001'] })
    await diceCommand.run(ctx)

    expect(replies[0]).toContain('Usage')
  })

  it('rejects a single-sided die', async () => {
    const { ctx, replies } = createContextHarness({ command: diceCommand, args: ['1'] })
    await diceCommand.run(ctx)

    expect(replies[0]).toContain('Usage')
  })
})

describe('/coinflip', () => {
  it('returns heads or tails', async () => {
    const { ctx, replies } = createContextHarness({ command: coinflipCommand })
    await coinflipCommand.run(ctx)

    expect(replies[0]).toMatch(/🪙 \*(Heads|Tails)\*/)
  })
})

describe('/uuid', () => {
  it('generates a UUID v4', async () => {
    const { ctx, replies } = createContextHarness({ command: uuidCommand })
    await uuidCommand.run(ctx)

    expect(replies[0]).toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/)
  })
})

describe('/password', () => {
  function extractPassword(reply: string | undefined): string {
    const match = /`([^`]+)`/.exec(reply ?? '')
    return match?.[1] ?? ''
  }

  it('generates a 16 character password with mixed characters by default', async () => {
    const { ctx, replies } = createContextHarness({ command: passwordCommand })
    await passwordCommand.run(ctx)

    const password = extractPassword(replies[0])
    expect(password).toHaveLength(16)
    expect(password).toMatch(/[a-z]/)
    expect(password).toMatch(/[A-Z]/)
    expect(password).toMatch(/\d/)
    expect(password).toMatch(/[^a-zA-Z0-9]/)
  })

  it('honors a custom length', async () => {
    const { ctx, replies } = createContextHarness({ command: passwordCommand, args: ['64'] })
    await passwordCommand.run(ctx)

    expect(extractPassword(replies[0])).toHaveLength(64)
  })

  it('rejects lengths above the maximum', async () => {
    const { ctx, replies } = createContextHarness({ command: passwordCommand, args: ['65'] })
    await passwordCommand.run(ctx)

    expect(replies[0]).toContain('between 4 and 64')
  })

  it('rejects non-numeric lengths', async () => {
    const { ctx, replies } = createContextHarness({ command: passwordCommand, args: ['lots'] })
    await passwordCommand.run(ctx)

    expect(replies[0]).toContain('Usage')
  })
})

describe('/base64', () => {
  it('encodes text', async () => {
    const { ctx, replies } = createContextHarness({
      command: base64Command,
      args: ['encode', 'hello', 'world'],
    })
    await base64Command.run(ctx)

    expect(replies[0]).toBe('`aGVsbG8gd29ybGQ=`')
  })

  it('decodes text', async () => {
    const { ctx, replies } = createContextHarness({
      command: base64Command,
      args: ['decode', 'aGVsbG8gd29ybGQ='],
    })
    await base64Command.run(ctx)

    expect(replies[0]).toBe('hello world')
  })

  it('rejects invalid base64', async () => {
    const { ctx, replies } = createContextHarness({
      command: base64Command,
      args: ['decode', 'not-base64!'],
    })
    await base64Command.run(ctx)

    expect(replies[0]).toContain('Invalid base64')
  })

  it('shows usage without mode or text', async () => {
    const { ctx, replies } = createContextHarness({ command: base64Command, args: ['encode'] })
    await base64Command.run(ctx)

    expect(replies[0]).toContain('Usage')
  })
})

describe('/hash', () => {
  it('computes sha256', async () => {
    const { ctx, replies } = createContextHarness({ command: hashCommand, args: ['sha256', 'abc'] })
    await hashCommand.run(ctx)

    expect(replies[0]).toContain('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  })

  it('computes md5', async () => {
    const { ctx, replies } = createContextHarness({ command: hashCommand, args: ['md5', 'abc'] })
    await hashCommand.run(ctx)

    expect(replies[0]).toContain('900150983cd24fb0d6963f7d28e17f72')
  })

  it('is case-insensitive for the algorithm', async () => {
    const { ctx, replies } = createContextHarness({ command: hashCommand, args: ['SHA1', 'abc'] })
    await hashCommand.run(ctx)

    expect(replies[0]).toContain('a9993e364706816aba3e25717850c26c9cd0d89d')
  })

  it('rejects unsupported algorithms', async () => {
    const { ctx, replies } = createContextHarness({ command: hashCommand, args: ['crc32', 'abc'] })
    await hashCommand.run(ctx)

    expect(replies[0]).toContain('Unsupported algorithm')
  })

  it('shows usage without text', async () => {
    const { ctx, replies } = createContextHarness({ command: hashCommand, args: ['sha256'] })
    await hashCommand.run(ctx)

    expect(replies[0]).toContain('Usage')
  })
})

describe('/time', () => {
  const clockStart = Date.UTC(2024, 0, 2, 3, 4, 5)

  it('shows the current time in UTC without a timezone', async () => {
    const { ctx, replies } = createContextHarness({ command: timeCommand, clockStart })
    await timeCommand.run(ctx)

    expect(replies[0]).toContain('2024-01-02T03:04:05.000Z')
  })

  it('formats the time in the requested timezone', async () => {
    const { ctx, replies } = createContextHarness({
      command: timeCommand,
      clockStart,
      args: ['Asia/Jakarta'],
    })
    await timeCommand.run(ctx)

    expect(replies[0]).toContain('10:04:05')
    expect(replies[0]).toContain('Asia/Jakarta')
  })

  it('reports invalid timezones', async () => {
    const { ctx, replies } = createContextHarness({
      command: timeCommand,
      clockStart,
      args: ['Mars/Olympus'],
    })
    await timeCommand.run(ctx)

    expect(replies[0]).toContain('Invalid timezone')
  })
})

describe('/epoch', () => {
  const clockStart = 1_700_000_000_000

  it('shows seconds and milliseconds for the current time', async () => {
    const { ctx, replies } = createContextHarness({ command: epochCommand, clockStart })
    await epochCommand.run(ctx)

    expect(replies[0]).toContain('*1700000000*')
    expect(replies[0]).toContain('1700000000000 ms')
  })

  it('treats small values as seconds', async () => {
    const { ctx, replies } = createContextHarness({
      command: epochCommand,
      clockStart,
      args: ['1700000000'],
    })
    await epochCommand.run(ctx)

    expect(replies[0]).toContain('2023-11-14T22:13:20.000Z')
    expect(replies[0]).toContain('(1700000000000 ms)')
  })

  it('treats large values as milliseconds', async () => {
    const { ctx, replies } = createContextHarness({
      command: epochCommand,
      clockStart,
      args: ['1700000000000'],
    })
    await epochCommand.run(ctx)

    expect(replies[0]).toContain('2023-11-14T22:13:20.000Z')
  })

  it('rejects non-numeric input', async () => {
    const { ctx, replies } = createContextHarness({
      command: epochCommand,
      clockStart,
      args: ['yesterday'],
    })
    await epochCommand.run(ctx)

    expect(replies[0]).toContain('Usage')
  })
})

describe('/unit', () => {
  it('converts kilometers to miles', async () => {
    const { ctx, replies } = createContextHarness({ command: unitCommand, args: ['10', 'km', 'mi'] })
    await unitCommand.run(ctx)

    expect(replies[0]).toBe('10 km = *6.213712* mi')
  })

  it('converts kilograms to pounds', async () => {
    const { ctx, replies } = createContextHarness({ command: unitCommand, args: ['1', 'kg', 'lb'] })
    await unitCommand.run(ctx)

    expect(replies[0]).toBe('1 kg = *2.204623* lb')
  })

  it('converts celsius to fahrenheit', async () => {
    const { ctx, replies } = createContextHarness({ command: unitCommand, args: ['100', 'c', 'f'] })
    await unitCommand.run(ctx)

    expect(replies[0]).toBe('100 c = *212* f')
  })

  it('converts fahrenheit to celsius', async () => {
    const { ctx, replies } = createContextHarness({ command: unitCommand, args: ['32', 'F', 'C'] })
    await unitCommand.run(ctx)

    expect(replies[0]).toBe('32 f = *0* c')
  })

  it('converts celsius to kelvin', async () => {
    const { ctx, replies } = createContextHarness({ command: unitCommand, args: ['0', 'c', 'k'] })
    await unitCommand.run(ctx)

    expect(replies[0]).toBe('0 c = *273.15* k')
  })

  it('is case-insensitive', async () => {
    const { ctx, replies } = createContextHarness({ command: unitCommand, args: ['1', 'MI', 'KM'] })
    await unitCommand.run(ctx)

    expect(replies[0]).toBe('1 mi = *1.609344* km')
  })

  it('rejects unsupported units', async () => {
    const { ctx, replies } = createContextHarness({ command: unitCommand, args: ['1', 'kg', 'm'] })
    await unitCommand.run(ctx)

    expect(replies[0]).toContain('Unsupported conversion')
  })

  it('rejects non-numeric values', async () => {
    const { ctx, replies } = createContextHarness({ command: unitCommand, args: ['many', 'km', 'mi'] })
    await unitCommand.run(ctx)

    expect(replies[0]).toContain('Invalid value')
  })

  it('shows usage when arguments are missing', async () => {
    const { ctx, replies } = createContextHarness({ command: unitCommand, args: ['1', 'km'] })
    await unitCommand.run(ctx)

    expect(replies[0]).toContain('Usage')
  })
})

describe('/reminders and /cancelreminder', () => {
  it('lists pending reminders for this chat', async () => {
    const { ctx, replies } = createContextHarness({ command: remindersCommand })
    ctx.db.reminders.create(ctx.message.chatJid, ctx.message.senderJid, 'buy milk', 1_700_000_060_000)
    ctx.db.reminders.create(ctx.message.chatJid, ctx.message.senderJid, 'call mom', 1_700_000_000_000)
    // Reminder in another chat must not be listed.
    ctx.db.reminders.create('other@s.whatsapp.net', 'other@s.whatsapp.net', 'elsewhere', 1_700_000_000_000)

    await remindersCommand.run(ctx)

    expect(replies[0]).toContain('(2)')
    expect(replies[0]).toContain('call mom')
    expect(replies[0]).toContain('buy milk')
    expect(replies[0]).not.toContain('elsewhere')
    expect(replies[0]).toContain('2023-11-14 22:13 UTC')
  })

  it('reports when there are no reminders', async () => {
    const { ctx, replies } = createContextHarness({ command: remindersCommand })
    await remindersCommand.run(ctx)

    expect(replies[0]).toContain('No pending reminders')
  })

  it('cancels a reminder by id', async () => {
    const { ctx, replies } = createContextHarness({ command: cancelReminderCommand })
    const reminder = ctx.db.reminders.create(ctx.message.chatJid, ctx.message.senderJid, 'buy milk', 2000)
    ctx.args = [String(reminder.id)]

    await cancelReminderCommand.run(ctx)

    expect(replies[0]).toContain(`#${reminder.id}`)
    expect(ctx.db.reminders.countPending()).toBe(0)
  })

  it('does not cancel a reminder from another chat', async () => {
    const { ctx, replies } = createContextHarness({ command: cancelReminderCommand })
    const reminder = ctx.db.reminders.create('other@s.whatsapp.net', 'other@s.whatsapp.net', 'x', 2000)
    ctx.args = [String(reminder.id)]

    await cancelReminderCommand.run(ctx)

    expect(replies[0]).toContain('No pending reminder')
    expect(ctx.db.reminders.countPending()).toBe(1)
  })

  it('validates the id', async () => {
    const { ctx, replies } = createContextHarness({ command: cancelReminderCommand, args: ['abc'] })
    await cancelReminderCommand.run(ctx)

    expect(replies[0]).toContain('Usage')
  })
})

describe('/schedules and /cancelschedule', () => {
  it('lists pending scheduled messages for this chat', async () => {
    const { ctx, replies } = createContextHarness({ command: schedulesCommand })
    ctx.db.scheduledMessages.create(ctx.message.chatJid, ctx.message.senderJid, 'standup', 1_700_000_000_000)

    await schedulesCommand.run(ctx)

    expect(replies[0]).toContain('(1)')
    expect(replies[0]).toContain('standup')
    expect(replies[0]).toContain('2023-11-14 22:13 UTC')
  })

  it('reports when there are no scheduled messages', async () => {
    const { ctx, replies } = createContextHarness({ command: schedulesCommand })
    await schedulesCommand.run(ctx)

    expect(replies[0]).toContain('No pending scheduled messages')
  })

  it('cancels a scheduled message by id', async () => {
    const { ctx, replies } = createContextHarness({ command: cancelScheduleCommand })
    const scheduled = ctx.db.scheduledMessages.create(ctx.message.chatJid, ctx.message.senderJid, 'hi', 2000)
    ctx.args = [String(scheduled.id)]

    await cancelScheduleCommand.run(ctx)

    expect(replies[0]).toContain(`#${scheduled.id}`)
    expect(ctx.db.scheduledMessages.countPending()).toBe(0)
  })

  it('reports unknown ids', async () => {
    const { ctx, replies } = createContextHarness({ command: cancelScheduleCommand, args: ['99'] })
    await cancelScheduleCommand.run(ctx)

    expect(replies[0]).toContain('No pending scheduled message')
  })

  it('validates the id', async () => {
    const { ctx, replies } = createContextHarness({ command: cancelScheduleCommand, args: ['1.5'] })
    await cancelScheduleCommand.run(ctx)

    expect(replies[0]).toContain('Usage')
  })
})

describe('/usage', () => {
  const clockStart = Date.UTC(2024, 5, 15, 12, 0, 0)

  function seed(ctx: ReturnType<typeof createContextHarness>['ctx']): void {
    const now = ctx.now()
    ctx.db.usage.record(ctx.message.chatJid, ctx.message.senderJid, 'gpt', 10, 5, now)
    ctx.db.usage.record(ctx.message.chatJid, ctx.message.senderJid, 'gpt', 7, 3, now - 2 * 86_400_000)
  }

  it('reports today\u2019s tokens by default', async () => {
    const { ctx, replies } = createContextHarness({
      command: usageCommand,
      isOwner: true,
      clockStart,
    })
    seed(ctx)

    await usageCommand.run(ctx)

    expect(replies[0]).toBe('AI tokens today: *15*')
  })

  it('reports total tokens', async () => {
    const { ctx, replies } = createContextHarness({
      command: usageCommand,
      isOwner: true,
      clockStart,
      args: ['total'],
    })
    seed(ctx)

    await usageCommand.run(ctx)

    expect(replies[0]).toBe('AI tokens in total: *25*')
  })

  it('rejects unknown scopes', async () => {
    const { ctx, replies } = createContextHarness({
      command: usageCommand,
      isOwner: true,
      clockStart,
      args: ['week'],
    })
    await usageCommand.run(ctx)

    expect(replies[0]).toContain('Usage')
  })
})

describe('/settings', () => {
  it('shows the active non-secret configuration', async () => {
    const { ctx, replies } = createContextHarness({ command: settingsCommand, isOwner: true })
    await settingsCommand.run(ctx)

    expect(replies[0]).toContain('/')
    expect(replies[0]).toContain('gpt-4o-mini')
    expect(replies[0]).toContain('qr')
    expect(replies[0]).toContain('10')
    expect(replies[0]).toContain('2000')
    expect(replies[0]).toContain('30000')
    expect(replies[0]).toContain('AI enabled: no')
  })

  it('never prints the API key', async () => {
    const { ctx, replies } = createContextHarness({ command: settingsCommand, isOwner: true })
    ctx.config = loadConfig({
      WHATSAPP_AUTH_METHOD: 'qr',
      OPENAI_API_KEY: 'sk-super-secret',
      OPENAI_MODEL: 'gpt-test',
    })

    await settingsCommand.run(ctx)

    expect(replies[0]).toContain('AI enabled: yes')
    expect(replies[0]).toContain('gpt-test')
    expect(replies[0]).not.toContain('sk-super-secret')
  })
})
