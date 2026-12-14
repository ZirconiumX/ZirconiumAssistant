import type { InteractiveButton } from '../whatsapp/types.js'
import type { PendingAction } from './pending-actions.js'

const PREFIX = 'pa'

/** Confirm/cancel buttons for a pending action. */
export function pendingActionButtons(action: PendingAction): InteractiveButton[] {
  return [
    { id: `${PREFIX}:confirm:${action.id}`, text: 'Confirm' },
    { id: `${PREFIX}:cancel:${action.id}`, text: 'Cancel' },
  ]
}

export interface PendingActionSelection {
  verb: 'confirm' | 'cancel'
  token: string
}

/** Parses a button id produced by `pendingActionButtons`, ignoring anything else. */
export function parsePendingActionReply(id: string | undefined): PendingActionSelection | undefined {
  if (!id) return undefined
  const [prefix, verb, token] = id.split(':')
  if (prefix !== PREFIX || !token) return undefined
  if (verb !== 'confirm' && verb !== 'cancel') return undefined
  return { verb, token }
}

/**
 * A reply belongs to the action when both message ids are known and match.
 * Missing ids are tolerated: the action token is already unguessable.
 */
export function matchesPendingAction(action: PendingAction, quotedId: string | undefined): boolean {
  if (!action.messageId || !quotedId) return true
  return action.messageId === quotedId
}
