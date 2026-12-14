import { describe, expect, it } from 'vitest'
import { ageCommand } from '../../src/commands/utility/age.js'
import { bookmarkCommand } from '../../src/commands/utility/bookmark.js'
import { countdownCommand } from '../../src/commands/utility/countdown.js'
import { noteCommand } from '../../src/commands/utility/note.js'
import { pollCommand } from '../../src/commands/utility/poll.js'
import { todoCommand } from '../../src/commands/utility/todo.js'
import type { Command } from '../../src/commands/types.js'
import { createContextHarness } from '../fixtures/context.js'

function harnessFor(command: Command, args: string[], clockStart?: number) {
  return createContextHarness({ command, args, ...(clockStart === undefined ? {} : { clockStart }) })
}

describe('/todo', () => {
  it('adds a todo, persists it and lists it with its id', async () => {
    const { ctx, replies } = harnessFor(todoCommand, ['add', 'buy', 'milk'])

    await todoCommand.run(ctx)
    expect(replies[0]).toContain('#1')
    expect(replies[0]).toContain('buy milk')

    ctx.args = ['list']
    await todoCommand.run(ctx)
    expect(replies[1]).toContain('#1 - buy milk')

    const stored = ctx.db.todos.list(ctx.message.chatJid)
    expect(stored).toHaveLength(1)
    expect(stored[0]?.content).toBe('buy milk')
  })

  it('marks a todo as done and hides it from the open list', async () => {
    const { ctx, replies } = harnessFor(todoCommand, ['add', 'write tests'])
    await todoCommand.run(ctx)

    ctx.args = ['done', '1']
    await todoCommand.run(ctx)
    expect(replies[1]).toContain('marked as done')

    ctx.args = ['list']
    await todoCommand.run(ctx)
    expect(replies[2]).toContain('No open todos')
    expect(ctx.db.todos.list(ctx.message.chatJid, true)[0]?.done).toBe(true)
  })

  it('removes a todo from the database', async () => {
    const { ctx, replies } = harnessFor(todoCommand, ['add', 'temporary'])
    await todoCommand.run(ctx)

    ctx.args = ['remove', '1']
    await todoCommand.run(ctx)
    expect(replies[1]).toContain('removed')
    expect(ctx.db.todos.list(ctx.message.chatJid, true)).toHaveLength(0)
  })

  it('reports unknown ids', async () => {
    const { ctx, replies } = harnessFor(todoCommand, ['done', '99'])
    await todoCommand.run(ctx)
    expect(replies[0]).toContain('not found')

    ctx.args = ['remove', '99']
    await todoCommand.run(ctx)
    expect(replies[1]).toContain('not found')
  })

  it('shows usage for missing text, bad ids and unknown actions', async () => {
    const { ctx, replies } = harnessFor(todoCommand, ['add'])
    await todoCommand.run(ctx)
    expect(replies[0]).toContain('Usage')

    ctx.args = ['done', 'abc']
    await todoCommand.run(ctx)
    expect(replies[1]).toContain('Usage')

    ctx.args = ['frobnicate']
    await todoCommand.run(ctx)
    expect(replies[2]).toContain('Unknown todo action')
  })
})

describe('/note', () => {
  it('adds, lists, shows and deletes a note', async () => {
    const { ctx, replies } = harnessFor(noteCommand, ['add', 'Groceries', 'milk', 'and', 'eggs'])

    await noteCommand.run(ctx)
    expect(replies[0]).toContain('#1')
    expect(replies[0]).toContain('Groceries')

    ctx.args = ['list']
    await noteCommand.run(ctx)
    expect(replies[1]).toContain('#1 - Groceries')

    ctx.args = ['show', '1']
    await noteCommand.run(ctx)
    expect(replies[2]).toContain('milk and eggs')

    ctx.args = ['delete', '1']
    await noteCommand.run(ctx)
    expect(replies[3]).toContain('deleted')
    expect(ctx.db.notes.find(ctx.message.chatJid, 1)).toBeUndefined()
  })

  it('shows usage for a note without content', async () => {
    const { ctx, replies } = harnessFor(noteCommand, ['add', 'OnlyTitle'])
    await noteCommand.run(ctx)
    expect(replies[0]).toContain('Usage')
    expect(ctx.db.notes.list(ctx.message.chatJid)).toHaveLength(0)
  })

  it('reports unknown ids and invalid ids', async () => {
    const { ctx, replies } = harnessFor(noteCommand, ['show', '42'])
    await noteCommand.run(ctx)
    expect(replies[0]).toContain('not found')

    ctx.args = ['delete', '42']
    await noteCommand.run(ctx)
    expect(replies[1]).toContain('not found')

    ctx.args = ['show', 'nope']
    await noteCommand.run(ctx)
    expect(replies[2]).toContain('Usage')
  })

  it('lists an empty state and rejects unknown actions', async () => {
    const { ctx, replies } = harnessFor(noteCommand, ['list'])
    await noteCommand.run(ctx)
    expect(replies[0]).toContain('No notes yet')

    ctx.args = ['explode']
    await noteCommand.run(ctx)
    expect(replies[1]).toContain('Unknown note action')
  })
})

describe('/bookmark', () => {
  it('adds, lists and removes a bookmark', async () => {
    const { ctx, replies } = harnessFor(bookmarkCommand, ['add', 'https://example.com', 'docs'])

    await bookmarkCommand.run(ctx)
    expect(replies[0]).toContain('#1')

    ctx.args = ['list']
    await bookmarkCommand.run(ctx)
    expect(replies[1]).toContain('#1 - https://example.com docs')

    ctx.args = ['remove', '1']
    await bookmarkCommand.run(ctx)
    expect(replies[2]).toContain('removed')
    expect(ctx.db.bookmarks.list(ctx.message.chatJid)).toHaveLength(0)
  })

  it('shows usage without content', async () => {
    const { ctx, replies } = harnessFor(bookmarkCommand, ['add'])
    await bookmarkCommand.run(ctx)
    expect(replies[0]).toContain('Usage')
  })

  it('reports unknown ids and invalid ids', async () => {
    const { ctx, replies } = harnessFor(bookmarkCommand, ['remove', '7'])
    await bookmarkCommand.run(ctx)
    expect(replies[0]).toContain('not found')

    ctx.args = ['remove', 'zero']
    await bookmarkCommand.run(ctx)
    expect(replies[1]).toContain('Usage')
  })

  it('lists an empty state and rejects unknown actions', async () => {
    const { ctx, replies } = harnessFor(bookmarkCommand, [])
    await bookmarkCommand.run(ctx)
    expect(replies[0]).toContain('No bookmarks yet')

    ctx.args = ['nuke']
    await bookmarkCommand.run(ctx)
    expect(replies[1]).toContain('Unknown bookmark action')
  })
})

describe('/poll', () => {
  it('sends a poll and confirms it', async () => {
    const { ctx, replies, whatsapp, chat } = harnessFor(pollCommand, ['Lunch?', '|', 'Pizza', '|', 'Sushi'])

    await pollCommand.run(ctx)

    const call = whatsapp.calls.find((entry) => entry.method === 'sendPoll')
    expect(call?.args[0]).toBe(chat.jid)
    expect(call?.args[1]).toBe('Lunch?')
    expect(call?.args[2]).toEqual(['Pizza', 'Sushi'])
    expect(replies[0]).toContain('Poll sent')
    expect(replies[0]).toContain('Pizza')
  })

  it('ignores blank options between separators', async () => {
    const { ctx, whatsapp } = harnessFor(pollCommand, ['Best?', '|', 'a', '|', '', '|', 'b'])
    await pollCommand.run(ctx)
    const call = whatsapp.calls.find((entry) => entry.method === 'sendPoll')
    expect(call?.args[2]).toEqual(['a', 'b'])
  })

  it('rejects a poll without a question or options', async () => {
    const { ctx, replies, whatsapp } = harnessFor(pollCommand, [])
    await pollCommand.run(ctx)
    expect(replies[0]).toContain('Usage')

    ctx.args = ['Question only']
    await pollCommand.run(ctx)
    expect(replies[1]).toContain('at least 2 options')

    ctx.args = ['Question', '|', 'single']
    await pollCommand.run(ctx)
    expect(replies[2]).toContain('at least 2 options')

    ctx.args = ['|', 'a', '|', 'b']
    await pollCommand.run(ctx)
    expect(replies[3]).toContain('at least 2 options')

    expect(whatsapp.calls.some((entry) => entry.method === 'sendPoll')).toBe(false)
  })

  it('rejects more than 10 options', async () => {
    const args = ['Q', ...Array.from({ length: 11 }, (_, index) => `| o${index}`)]
    const { ctx, replies, whatsapp } = harnessFor(pollCommand, args)

    await pollCommand.run(ctx)

    expect(replies[0]).toContain('at most 10 options')
    expect(whatsapp.calls.some((entry) => entry.method === 'sendPoll')).toBe(false)
  })
})

describe('/countdown', () => {
  const clockStart = new Date(2026, 0, 15, 12, 0, 0).getTime()

  it('shows the remaining time until a date and time', async () => {
    const { ctx, replies } = harnessFor(countdownCommand, ['2026-01-17', '12:00'], clockStart)
    await countdownCommand.run(ctx)
    expect(replies[0]).toContain('2d')
    expect(replies[0]).toContain('2026-01-17 12:00')
  })

  it('defaults the time to midnight for a date-only input', async () => {
    const { ctx, replies } = harnessFor(countdownCommand, ['2026-01-16'], clockStart)
    await countdownCommand.run(ctx)
    expect(replies[0]).toContain('12h')
  })

  it('reports dates in the past', async () => {
    const { ctx, replies } = harnessFor(countdownCommand, ['2026-01-10'], clockStart)
    await countdownCommand.run(ctx)
    expect(replies[0]).toContain('already passed')
  })

  it('rejects invalid and impossible dates', async () => {
    const { ctx, replies } = harnessFor(countdownCommand, ['tomorrow'], clockStart)
    await countdownCommand.run(ctx)
    expect(replies[0]).toContain('Invalid date')

    ctx.args = ['2026-02-30']
    await countdownCommand.run(ctx)
    expect(replies[1]).toContain('Invalid date')

    ctx.args = ['2026-01-16', '25:00']
    await countdownCommand.run(ctx)
    expect(replies[2]).toContain('Invalid date')
  })

  it('shows usage without a date', async () => {
    const { ctx, replies } = harnessFor(countdownCommand, [], clockStart)
    await countdownCommand.run(ctx)
    expect(replies[0]).toContain('Usage')
  })
})

describe('/age', () => {
  const clockStart = new Date(2026, 0, 15, 9, 30, 0).getTime()

  it('computes years, months and days on a birthday', async () => {
    const { ctx, replies } = harnessFor(ageCommand, ['2000-01-15'], clockStart)
    await ageCommand.run(ctx)
    expect(replies[0]).toContain('26 years, 0 months and 0 days')
  })

  it('computes a partial calendar difference', async () => {
    const { ctx, replies } = harnessFor(ageCommand, ['2000-03-20'], clockStart)
    await ageCommand.run(ctx)
    expect(replies[0]).toContain('25 years, 9 months and 26 days')
  })

  it('rejects future dates', async () => {
    const { ctx, replies } = harnessFor(ageCommand, ['2027-01-01'], clockStart)
    await ageCommand.run(ctx)
    expect(replies[0]).toContain('future')
  })

  it('rejects invalid and impossible dates', async () => {
    const { ctx, replies } = harnessFor(ageCommand, ['yesterday'], clockStart)
    await ageCommand.run(ctx)
    expect(replies[0]).toContain('Invalid date')

    ctx.args = ['2000-02-30']
    await ageCommand.run(ctx)
    expect(replies[1]).toContain('Invalid date')
  })

  it('shows usage without a date', async () => {
    const { ctx, replies } = harnessFor(ageCommand, [], clockStart)
    await ageCommand.run(ctx)
    expect(replies[0]).toContain('Usage')
  })
})
