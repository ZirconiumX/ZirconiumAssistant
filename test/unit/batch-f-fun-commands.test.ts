import { describe, expect, it } from 'vitest'
import { EIGHT_BALL_ANSWERS, eightBallCommand } from '../../src/commands/fun/eightball.js'
import { jokeCommand, JOKES } from '../../src/commands/fun/joke.js'
import { leaderboardCommand } from '../../src/commands/fun/leaderboard.js'
import { QUOTES, quoteCommand } from '../../src/commands/fun/quote.js'
import { rankCommand } from '../../src/commands/fun/rank.js'
import { rateCommand, rateScore } from '../../src/commands/fun/rate.js'
import { progressBar, shipCommand, shipScore } from '../../src/commands/fun/ship.js'
import { TRIVIA, triviaCommand } from '../../src/commands/fun/trivia.js'
import { createContextHarness } from '../fixtures/context.js'

describe('/8ball', () => {
  it('requires a question', async () => {
    const { ctx, replies } = createContextHarness({ command: eightBallCommand })
    await eightBallCommand.run(ctx)
    expect(replies[0]).toContain('Usage')
  })

  it('answers with a classic 8-ball response', async () => {
    const { ctx, replies } = createContextHarness({
      command: eightBallCommand,
      args: ['Will', 'it', 'rain?'],
    })
    await eightBallCommand.run(ctx)
    const reply = replies[0] ?? ''
    expect(reply.startsWith('🎱 ')).toBe(true)
    expect(EIGHT_BALL_ANSWERS as readonly string[]).toContain(reply.slice('🎱 '.length))
  })
})

describe('/quote', () => {
  it('shares one of the static quotes', async () => {
    const { ctx, replies } = createContextHarness({ command: quoteCommand })
    await quoteCommand.run(ctx)
    const reply = replies[0] ?? ''
    expect(QUOTES.some((quote) => reply.includes(quote.text) && reply.includes(quote.author))).toBe(true)
  })
})

describe('/joke', () => {
  it('tells one of the static jokes', async () => {
    const { ctx, replies } = createContextHarness({ command: jokeCommand })
    await jokeCommand.run(ctx)
    const reply = replies[0] ?? ''
    expect(reply.startsWith('😂 ')).toBe(true)
    expect(JOKES).toContain(reply.slice('😂 '.length))
  })
})

describe('/trivia', () => {
  it('asks a question and reveals the answer in the same message', async () => {
    const { ctx, replies } = createContextHarness({ command: triviaCommand })
    await triviaCommand.run(ctx)
    const reply = replies[0] ?? ''
    const entry = TRIVIA.find((item) => reply.includes(item.question))
    expect(entry).toBeDefined()
    expect(reply).toContain('*Answer:*')
    expect(reply).toContain(entry!.answer)
  })
})

describe('/ship', () => {
  it('requires at least two names', async () => {
    const { ctx, replies } = createContextHarness({ command: shipCommand, args: ['Alice'] })
    await shipCommand.run(ctx)
    expect(replies[0]).toContain('Usage')
  })

  it('is deterministic and reports the hash score with a progress bar', async () => {
    const first = createContextHarness({ command: shipCommand, args: ['Alice', 'Bob'] })
    const second = createContextHarness({ command: shipCommand, args: ['Alice', 'Bob'] })
    await shipCommand.run(first.ctx)
    await shipCommand.run(second.ctx)

    expect(first.replies[0]).toBe(second.replies[0])
    expect(first.replies[0]).toContain('Alice + Bob')
    expect(first.replies[0]).toContain(`*${shipScore('Alice', 'Bob')}%*`)
    expect(first.replies[0]).toContain(progressBar(shipScore('Alice', 'Bob'), 100))
    expect(shipScore('Alice', 'Bob')).toBe(100)
  })

  it('treats the pair symmetrically', () => {
    expect(shipScore('Alice', 'Bob')).toBe(shipScore('Bob', 'Alice'))
  })

  it('splits longer input in half', async () => {
    const { ctx, replies } = createContextHarness({
      command: shipCommand,
      args: ['Alice', 'Bob', 'Carol', 'Dave'],
    })
    await shipCommand.run(ctx)
    expect(replies[0]).toContain('Alice Bob + Carol Dave')
  })

  it('keeps scores within 0-100', () => {
    for (const [a, b] of [
      ['a', 'b'],
      ['', ''],
      ['Zirconium', 'Assistant'],
    ] as const) {
      const score = shipScore(a, b)
      expect(score).toBeGreaterThanOrEqual(0)
      expect(score).toBeLessThanOrEqual(100)
    }
  })

  it('renders progress bars', () => {
    expect(progressBar(0, 100)).toBe('░░░░░░░░░░')
    expect(progressBar(50, 100)).toBe('█████░░░░░')
    expect(progressBar(100, 100)).toBe('██████████')
    expect(progressBar(7, 10)).toBe('███████░░░')
    expect(progressBar(150, 100)).toBe('██████████')
  })
})

describe('/rate', () => {
  it('requires text', async () => {
    const { ctx, replies } = createContextHarness({ command: rateCommand })
    await rateCommand.run(ctx)
    expect(replies[0]).toContain('Usage')
  })

  it('is deterministic and pinned to the hash', async () => {
    const first = createContextHarness({ command: rateCommand, args: ['coffee'] })
    const second = createContextHarness({ command: rateCommand, args: ['coffee'] })
    await rateCommand.run(first.ctx)
    await rateCommand.run(second.ctx)

    expect(first.replies[0]).toBe(second.replies[0])
    expect(first.replies[0]).toContain('*5/10*')
    expect(rateScore('coffee')).toBe(5)
    expect(rateScore('tea')).toBe(1)
    expect(rateScore('Coffee')).toBe(rateScore('coffee'))
  })

  it('keeps scores within 0-10', () => {
    for (const text of ['', 'a', 'Hello World', 'Zirconium Assistant']) {
      const score = rateScore(text)
      expect(score).toBeGreaterThanOrEqual(0)
      expect(score).toBeLessThanOrEqual(10)
    }
  })
})

describe('/rank', () => {
  it('shows level 1 with no XP when the user has none', async () => {
    const { ctx, replies } = createContextHarness({ command: rankCommand })
    await rankCommand.run(ctx)
    expect(replies[0]).toContain('XP: *0*')
    expect(replies[0]).toContain('Level: *1*')
    expect(replies[0]).toContain(`${progressBar(0, 100)} 0/100`)
  })

  it('derives level and progress from seeded XP', async () => {
    const { ctx, replies } = createContextHarness({ command: rankCommand })
    ctx.db.xp.add(ctx.chat.jid, ctx.message.senderJid, 250, ctx.now())
    await rankCommand.run(ctx)
    expect(replies[0]).toContain('XP: *250*')
    expect(replies[0]).toContain('Level: *3*')
    expect(replies[0]).toContain(`${progressBar(50, 100)} 50/100`)
  })

  it('handles exact level boundaries', async () => {
    const { ctx, replies } = createContextHarness({ command: rankCommand })
    ctx.db.xp.add(ctx.chat.jid, ctx.message.senderJid, 100, ctx.now())
    await rankCommand.run(ctx)
    expect(replies[0]).toContain('Level: *2*')
    expect(replies[0]).toContain('0/100')
  })

  it('only counts the sender in the current chat', async () => {
    const { ctx, replies } = createContextHarness({ command: rankCommand })
    ctx.db.xp.add(ctx.chat.jid, 'someone-else@s.whatsapp.net', 500, ctx.now())
    await rankCommand.run(ctx)
    expect(replies[0]).toContain('XP: *0*')
    expect(replies[0]).toContain('Level: *1*')
  })
})

describe('/leaderboard', () => {
  it('handles an empty leaderboard', async () => {
    const { ctx, replies } = createContextHarness({ command: leaderboardCommand })
    await leaderboardCommand.run(ctx)
    expect(replies[0]).toContain('No XP')
  })

  it('orders by XP and resolves display names', async () => {
    const { ctx, replies } = createContextHarness({ command: leaderboardCommand })
    ctx.db.users.upsert('alice@s.whatsapp.net', 'Alice', ctx.now())
    ctx.db.users.upsert('bob@s.whatsapp.net', 'Bob', ctx.now())
    ctx.db.xp.add(ctx.chat.jid, 'alice@s.whatsapp.net', 50, ctx.now())
    ctx.db.xp.add(ctx.chat.jid, 'bob@s.whatsapp.net', 200, ctx.now())
    ctx.db.xp.add(ctx.chat.jid, 'carol@s.whatsapp.net', 100, ctx.now())

    await leaderboardCommand.run(ctx)
    const reply = replies[0] ?? ''

    expect(reply).toContain('1. Bob - 200 XP')
    expect(reply).toContain('2. carol@s.whatsapp.net - 100 XP')
    expect(reply).toContain('3. Alice - 50 XP')
    expect(reply.indexOf('Bob')).toBeLessThan(reply.indexOf('carol@s.whatsapp.net'))
    expect(reply.indexOf('carol@s.whatsapp.net')).toBeLessThan(reply.indexOf('Alice'))
  })

  it('shows at most the top 10', async () => {
    const { ctx, replies } = createContextHarness({ command: leaderboardCommand })
    for (let index = 1; index <= 12; index += 1) {
      ctx.db.xp.add(ctx.chat.jid, `user${index}@s.whatsapp.net`, index * 10, ctx.now())
    }

    await leaderboardCommand.run(ctx)
    const reply = replies[0] ?? ''

    expect(reply).toContain('1. user12@s.whatsapp.net - 120 XP')
    expect(reply).toContain('10. user3@s.whatsapp.net - 30 XP')
    expect(reply).not.toContain('11. ')
    expect(reply).not.toContain('user2@s.whatsapp.net')
  })
})
