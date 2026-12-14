/**
 * Serial task queue keyed by chat. Tasks for the same key run one after
 * another; a failing task does not block the next one.
 */
export class ChatQueue {
  private readonly tails = new Map<string, Promise<unknown>>()

  run<T>(key: string, task: () => Promise<T>): Promise<T> {
    const previous = this.tails.get(key) ?? Promise.resolve()
    const result = previous.then(task, task)
    const settled = result.then(
      () => undefined,
      () => undefined,
    )
    this.tails.set(key, settled)
    void settled.then(() => {
      if (this.tails.get(key) === settled) this.tails.delete(key)
    })
    return result
  }

  /** Number of chats with pending work, for diagnostics and tests. */
  get pending(): number {
    return this.tails.size
  }
}
