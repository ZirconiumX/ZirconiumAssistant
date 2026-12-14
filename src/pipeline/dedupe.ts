/**
 * Remembers recently processed message IDs so WhatsApp redeliveries are
 * handled only once. Bounded to avoid unbounded memory growth.
 */
export class MessageDeduplicator {
  private readonly seen = new Map<string, true>()

  constructor(private readonly capacity = 2000) {}

  isDuplicate(id: string): boolean {
    if (this.seen.has(id)) return true
    this.seen.set(id, true)
    if (this.seen.size > this.capacity) {
      const oldest = this.seen.keys().next().value
      if (oldest !== undefined) this.seen.delete(oldest)
    }
    return false
  }
}
