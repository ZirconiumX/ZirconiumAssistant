import { describe, expect, it } from 'vitest'
import { createRegistry } from '../../src/commands/registry.js'
import { makeCommand } from '../fixtures/context.js'

describe('CommandRegistry', () => {
  it('resolves commands by name and alias, case-insensitively', () => {
    const command = makeCommand({ name: 'ping', aliases: ['p'] })
    const registry = createRegistry([command])

    expect(registry.resolve('ping')).toBe(command)
    expect(registry.resolve('P')).toBe(command)
    expect(registry.resolve('unknown')).toBeUndefined()
  })

  it('rejects duplicate names and aliases', () => {
    const first = makeCommand({ name: 'ping' })
    const second = makeCommand({ name: 'other', aliases: ['ping'] })

    expect(() => createRegistry([first, second])).toThrow(/already registered/)
  })

  it('lists unique commands grouped by category', () => {
    const general = makeCommand({ name: 'ping', aliases: ['p'] })
    const owner = makeCommand({ name: 'reload', category: 'owner' })
    const registry = createRegistry([general, owner])

    expect(registry.all()).toHaveLength(2)
    expect(registry.byCategory('general')).toEqual([general])
    expect(registry.byCategory('owner')).toEqual([owner])
    expect(registry.byCategory('ai')).toEqual([])
  })
})
