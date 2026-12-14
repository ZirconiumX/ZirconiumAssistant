import type {
  GroupInfo,
  GroupParticipantAction,
  GroupSetting,
  InteractiveMessage,
  MediaPayload,
  WhatsAppActions,
} from '../../src/whatsapp/types.js'

export interface FakeWhatsAppActions extends WhatsAppActions {
  calls: Array<{ method: string; args: unknown[] }>
  groupInfo: GroupInfo | undefined
  media: MediaPayload | undefined
  botJids: string[]
}

export interface FakeWhatsAppOptions {
  groupInfo?: GroupInfo
  media?: MediaPayload
  botJids?: string[]
}

/** Records every WhatsApp action so command tests can assert on them. */
export function createFakeWhatsAppActions(options: FakeWhatsAppOptions = {}): FakeWhatsAppActions {
  const calls: Array<{ method: string; args: unknown[] }> = []
  const record = (method: string, args: unknown[]): void => {
    calls.push({ method, args })
  }

  const fake: FakeWhatsAppActions = {
    calls,
    groupInfo: options.groupInfo,
    media: options.media,
    botJids: options.botJids ?? ['628000@s.whatsapp.net'],

    getBotJids() {
      return fake.botJids
    },
    async getGroupInfo(jid: string): Promise<GroupInfo | undefined> {
      record('getGroupInfo', [jid])
      return fake.groupInfo
    },
    async updateGroupParticipants(jid: string, participants: string[], action: GroupParticipantAction) {
      record('updateGroupParticipants', [jid, participants, action])
    },
    async updateGroupSetting(jid: string, setting: GroupSetting) {
      record('updateGroupSetting', [jid, setting])
    },
    async updateGroupSubject(jid: string, subject: string) {
      record('updateGroupSubject', [jid, subject])
    },
    async updateGroupDescription(jid: string, description: string) {
      record('updateGroupDescription', [jid, description])
    },
    async getGroupInviteCode(jid: string) {
      record('getGroupInviteCode', [jid])
      return 'INVITE-CODE'
    },
    async revokeGroupInviteCode(jid: string) {
      record('revokeGroupInviteCode', [jid])
      return 'NEW-INVITE-CODE'
    },
    async joinGroup(code: string) {
      record('joinGroup', [code])
      return 'joined@g.us'
    },
    async leaveGroup(jid: string) {
      record('leaveGroup', [jid])
    },
    async updateBlockStatus(jid: string, action: 'block' | 'unblock') {
      record('updateBlockStatus', [jid, action])
    },
    async downloadMedia(messageId: string) {
      record('downloadMedia', [messageId])
      return fake.media
    },
    async sendMedia(jid: string, media: MediaPayload) {
      record('sendMedia', [jid, media])
    },
    async sendPoll(jid: string, name: string, pollOptions: string[], multiSelect?: boolean) {
      record('sendPoll', [jid, name, pollOptions, multiSelect])
    },
    async sendInteractive(jid: string, message: InteractiveMessage) {
      record('sendInteractive', [jid, message])
      return `interactive-${calls.length}`
    },
    async sendTextWithMentions(jid: string, text: string, mentions: string[]) {
      record('sendTextWithMentions', [jid, text, mentions])
    },
  }

  return fake
}
