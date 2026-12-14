import { describe, expect, it } from 'vitest'
import { PendingActionStore } from '../../src/ai/pending-actions.js'

describe('PendingActionStore', () => {
  it('stores and takes an action once', () => {
    const store = new PendingActionStore()
    store.set('chat', 'user', { description: 'do it', execute: async () => 'done' }, 1000)

    expect(store.peek('chat', 'user', 1000)?.description).toBe('do it')
    expect(store.take('chat', 'user', 1000)?.description).toBe('do it')
    expect(store.take('chat', 'user', 1000)).toBeUndefined()
  })

  it('isolates actions per chat and sender', () => {
    const store = new PendingActionStore()
    store.set('chat-a', 'user', { description: 'a', execute: async () => '' }, 0)

    expect(store.peek('chat-b', 'user', 0)).toBeUndefined()
    expect(store.peek('chat-a', 'other', 0)).toBeUndefined()
    expect(store.peek('chat-a', 'user', 0)?.description).toBe('a')
  })

  it('expires actions after the ttl', () => {
    const store = new PendingActionStore(1000)
    store.set('chat', 'user', { description: 'short lived', execute: async () => '' }, 0)

    expect(store.peek('chat', 'user', 999)).toBeDefined()
    expect(store.peek('chat', 'user', 1000)).toBeUndefined()
  })

  it('lists pending actions for a chat and sender', () => {
    const store = new PendingActionStore()
    store.set('chat', 'user', { description: 'do it', execute: async () => '' }, 0)

    expect(store.list('chat', 'user', 0)).toHaveLength(1)
    expect(store.list('chat', 'other', 0)).toHaveLength(0)
    expect(store.list('other', 'user', 0)).toHaveLength(0)
  })

  it('clears an action', () => {
    const store = new PendingActionStore()
    store.set('chat', 'user', { description: 'x', execute: async () => '' }, 0)
    store.clear('chat', 'user')
    expect(store.peek('chat', 'user', 0)).toBeUndefined()
  })

  it('assigns a unique token to every action', () => {
    const store = new PendingActionStore()
    const first = store.set('chat', 'user', { description: 'a', execute: async () => '' }, 0)
    const second = store.set('chat', 'user', { description: 'b', execute: async () => '' }, 0)

    expect(first.id).not.toBe(second.id)
  })

  it('attaches a message id only to the matching action', () => {
    const store = new PendingActionStore()
    const action = store.set('chat', 'user', { description: 'a', execute: async () => '' }, 0)

    store.attachMessageId('chat', 'user', 'other-token', 'WRONG')
    expect(store.peek('chat', 'user', 0)?.messageId).toBeUndefined()

    store.attachMessageId('chat', 'user', action.id, 'BOT-MSG')
    expect(store.peek('chat', 'user', 0)?.messageId).toBe('BOT-MSG')
  })
})
