import { describe, expect, it } from 'vitest'
import { ChatQueue } from '../../src/pipeline/queue.js'

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

describe('ChatQueue', () => {
  it('runs tasks for the same chat serially', async () => {
    const queue = new ChatQueue()
    const order: string[] = []

    const first = queue.run('chat', async () => {
      await delay(20)
      order.push('first')
    })
    const second = queue.run('chat', async () => {
      order.push('second')
    })

    await Promise.all([first, second])
    expect(order).toEqual(['first', 'second'])
  })

  it('continues with the next task after a failure', async () => {
    const queue = new ChatQueue()

    const failing = queue.run('chat', async () => {
      throw new Error('boom')
    })
    const next = queue.run('chat', async () => 'ok')

    await expect(failing).rejects.toThrow('boom')
    await expect(next).resolves.toBe('ok')
  })

  it('does not serialize different chats', async () => {
    const queue = new ChatQueue()
    const order: string[] = []

    const slow = queue.run('a', async () => {
      await delay(30)
      order.push('slow')
    })
    const fast = queue.run('b', async () => {
      order.push('fast')
    })

    await Promise.all([slow, fast])
    expect(order).toEqual(['fast', 'slow'])
  })
})
