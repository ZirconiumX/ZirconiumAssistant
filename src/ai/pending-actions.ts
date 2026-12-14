import { randomUUID } from 'node:crypto'

export interface PendingAction {
  /** Unique token that ties interactive button replies to this action. */
  id: string
  description: string
  execute: () => Promise<string>
  createdAt: number
  expiresAt: number
  /** Id of the interactive message that offered the buttons, when known. */
  messageId?: string
}

/**
 * Short-lived, per-chat/per-sender confirmations requested by the agent.
 * Actions are kept in memory and expire automatically.
 */
export class PendingActionStore {
  private readonly actions = new Map<string, PendingAction>()

  constructor(private readonly ttlMs = 5 * 60 * 1000) {}

  set(
    chatJid: string,
    senderJid: string,
    action: Pick<PendingAction, 'description' | 'execute'>,
    now: number,
  ): PendingAction {
    const pending: PendingAction = {
      id: randomUUID(),
      ...action,
      createdAt: now,
      expiresAt: now + this.ttlMs,
    }
    this.actions.set(this.key(chatJid, senderJid), pending)
    return pending
  }

  peek(chatJid: string, senderJid: string, now: number): PendingAction | undefined {
    const key = this.key(chatJid, senderJid)
    const action = this.actions.get(key)
    if (!action) return undefined
    if (action.expiresAt <= now) {
      this.actions.delete(key)
      return undefined
    }
    return action
  }

  /** Returns and removes the pending action. */
  take(chatJid: string, senderJid: string, now: number): PendingAction | undefined {
    const action = this.peek(chatJid, senderJid, now)
    if (action) this.actions.delete(this.key(chatJid, senderJid))
    return action
  }

  /**
   * Binds the id of the interactive message that offered the buttons to the
   * pending action, so a later reply can be checked against the message it
   * quotes.
   */
  attachMessageId(
    chatJid: string,
    senderJid: string,
    actionId: string,
    messageId: string | undefined,
  ): void {
    if (!messageId) return
    const action = this.actions.get(this.key(chatJid, senderJid))
    if (!action || action.id !== actionId) return
    action.messageId = messageId
  }

  clear(chatJid: string, senderJid: string): void {
    this.actions.delete(this.key(chatJid, senderJid))
  }

  /** Pending actions for this chat and sender (at most one per key). */
  list(chatJid: string, senderJid: string, now: number): PendingAction[] {
    const action = this.peek(chatJid, senderJid, now)
    return action ? [action] : []
  }

  private key(chatJid: string, senderJid: string): string {
    return `${chatJid}:${senderJid}`
  }
}
