import { describe, expect, it } from 'vitest'
import { createCooldownMiddleware } from '../../src/commands/middleware/cooldown.js'
import { compose } from '../../src/commands/middleware/index.js'
import { permissionMiddleware } from '../../src/commands/middleware/permission.js'
import { createRateLimitMiddleware } from '../../src/commands/middleware/rate-limit.js'
import { createTimeoutMiddleware } from '../../src/commands/middleware/timeout.js'
import { CommandError, RateLimitError } from '../../src/core/errors.js'
import { createContextHarness, makeCommand } from '../fixtures/context.js'

describe('permissionMiddleware', () => {
  it('blocks owner-only commands for regular users', async () => {
    const command = makeCommand({ name: 'owner-cmd', permission: 'owner' })
    const { ctx, replies } = createContextHarness({ command, isOwner: false })

    let ran = false
    await compose([permissionMiddleware, async () => {
      ran = true
    }])(ctx)

    expect(ran).toBe(false)
    expect(replies[0]).toContain('owner')
  })

  it('allows owner-only commands for owners', async () => {
    const command = makeCommand({ name: 'owner-cmd', permission: 'owner' })
    const { ctx } = createContextHarness({ command, isOwner: true })

    let ran = false
    await compose([permissionMiddleware, async () => {
      ran = true
    }])(ctx)

    expect(ran).toBe(true)
  })

  it('allows regular commands for everyone', async () => {
    const command = makeCommand({ name: 'regular' })
    const { ctx } = createContextHarness({ command, isOwner: false })

    let ran = false
    await compose([permissionMiddleware, async () => {
      ran = true
    }])(ctx)

    expect(ran).toBe(true)
  })
})

describe('cooldown middleware', () => {
  it('blocks repeated use inside the window and allows it afterwards', async () => {
    const command = makeCommand({ name: 'cool', cooldown: 10 })
    const { ctx, clock, replies } = createContextHarness({ command, clockStart: 1000 })
    const chain = compose([createCooldownMiddleware(clock), async () => {
      runs += 1
    }])
    let runs = 0

    await chain(ctx)
    clock.advance(5_000)
    await chain(ctx)
    expect(runs).toBe(1)
    expect(replies[0]).toContain('Please wait')

    clock.advance(6_000)
    await chain(ctx)
    expect(runs).toBe(2)
  })
})

describe('rate limit middleware', () => {
  it('allows the burst, rejects the next request, then refills', async () => {
    const { ctx, clock } = createContextHarness({ command: makeCommand({ name: 'noop' }), clockStart: 0 })
    const chain = compose([createRateLimitMiddleware(clock, 2), async () => {}])

    await chain(ctx)
    await chain(ctx)
    await expect(chain(ctx)).rejects.toBeInstanceOf(RateLimitError)

    clock.advance(60_000)
    await chain(ctx)
  })
})

describe('timeout middleware', () => {
  it('rejects a command that runs too long', async () => {
    const { ctx } = createContextHarness({ command: makeCommand({ name: 'slow' }) })
    const chain = compose([createTimeoutMiddleware(20), () => new Promise<void>(() => {})])

    await expect(chain(ctx)).rejects.toBeInstanceOf(CommandError)
  })

  it('passes through fast commands', async () => {
    const { ctx } = createContextHarness({ command: makeCommand({ name: 'fast' }) })
    let ran = false
    const chain = compose([createTimeoutMiddleware(1000), async () => {
      ran = true
    }])

    await chain(ctx)
    expect(ran).toBe(true)
  })
})
