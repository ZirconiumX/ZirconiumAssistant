/**
 * Insertion-ordered set with a maximum size. When the capacity is exceeded,
 * the oldest entry is evicted. Used to remember recently seen message IDs.
 */
export class BoundedSet<T> {
  private readonly items = new Set<T>()

  constructor(private readonly capacity = 1000) {
    if (capacity <= 0) throw new RangeError('capacity must be positive')
  }

  add(item: T): void {
    if (this.items.has(item)) this.items.delete(item)
    this.items.add(item)
    while (this.items.size > this.capacity) {
      const oldest = this.items.values().next().value
      if (oldest === undefined) break
      this.items.delete(oldest)
    }
  }

  has(item: T): boolean {
    return this.items.has(item)
  }

  get size(): number {
    return this.items.size
  }
}

/** Insertion-ordered map with a maximum size and oldest-entry eviction. */
export class BoundedMap<K, V> {
  private readonly items = new Map<K, V>()

  constructor(private readonly capacity = 1000) {
    if (capacity <= 0) throw new RangeError('capacity must be positive')
  }

  set(key: K, value: V): void {
    if (this.items.has(key)) this.items.delete(key)
    this.items.set(key, value)
    while (this.items.size > this.capacity) {
      const oldest = this.items.keys().next().value
      if (oldest === undefined) break
      this.items.delete(oldest)
    }
  }

  get(key: K): V | undefined {
    return this.items.get(key)
  }

  delete(key: K): void {
    this.items.delete(key)
  }

  get size(): number {
    return this.items.size
  }
}
