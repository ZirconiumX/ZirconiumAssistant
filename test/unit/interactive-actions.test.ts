import { describe, expect, it } from 'vitest'
import {
  matchesPendingAction,
  parsePendingActionReply,
  pendingActionButtons,
} from '../../src/ai/interactive-actions.js'
import type { PendingAction } from '../../src/ai/pending-actions.js'

function makeAction(overrides: Partial<PendingAction> = {}): PendingAction {
  return {
    id: 'token-1',
    description: '/broadcast hi',
    execute: async () => 'sent',
    createdAt: 0,
    expiresAt: 1000,
    ...overrides,
  }
}

describe('interactive pending actions', () => {
  it('builds confirm and cancel buttons carrying the action token', () => {
    expect(pendingActionButtons(makeAction())).toEqual([
      { id: 'pa:confirm:token-1', text: 'Confirm' },
      { id: 'pa:cancel:token-1', text: 'Cancel' },
    ])
  })

  it('parses only well-formed pending action ids', () => {
    expect(parsePendingActionReply('pa:confirm:token-1')).toEqual({ verb: 'confirm', token: 'token-1' })
    expect(parsePendingActionReply('pa:cancel:token-1')).toEqual({ verb: 'cancel', token: 'token-1' })
    expect(parsePendingActionReply('help:general')).toBeUndefined()
    expect(parsePendingActionReply('pa:explode:token-1')).toBeUndefined()
    expect(parsePendingActionReply('pa:confirm')).toBeUndefined()
    expect(parsePendingActionReply(undefined)).toBeUndefined()
  })

  it('checks the quoted message when both ids are known', () => {
    expect(matchesPendingAction(makeAction({ messageId: 'MSG' }), 'MSG')).toBe(true)
    expect(matchesPendingAction(makeAction({ messageId: 'MSG' }), 'OTHER')).toBe(false)
    expect(matchesPendingAction(makeAction({ messageId: 'MSG' }), undefined)).toBe(true)
    expect(matchesPendingAction(makeAction(), 'ANY')).toBe(true)
  })
})
