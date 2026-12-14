import { getInteractiveResponse } from '@whiskeysockets/baileys'
import type { WAMessage } from '@whiskeysockets/baileys'
import type { Clock } from '../core/clock.js'
import { isGroupJid, stripDeviceSuffix } from '../core/jid.js'
import type { InteractiveReply, InternalMessage } from './types.js'

type MessageContent = NonNullable<WAMessage['message']>

function extractText(content: MessageContent): string | null {
  return (
    content.conversation ??
    content.extendedTextMessage?.text ??
    content.imageMessage?.caption ??
    content.videoMessage?.caption ??
    content.documentMessage?.caption ??
    null
  )
}

function hasMedia(content: MessageContent): boolean {
  return Boolean(
    content.imageMessage ??
      content.videoMessage ??
      content.audioMessage ??
      content.documentMessage ??
      content.stickerMessage,
  )
}

function toMillis(timestamp: WAMessage['messageTimestamp']): number | null {
  if (timestamp === null || timestamp === undefined) return null
  const seconds = Number(timestamp)
  return Number.isFinite(seconds) ? seconds * 1000 : null
}

/** Turns a button, list or flow reply into the internal shape. */
function extractInteractive(raw: WAMessage): InteractiveReply | undefined {
  const response = getInteractiveResponse(raw)
  if (!response) return undefined

  const quoted = response.quotedId ? { quotedId: response.quotedId } : {}
  switch (response.type) {
    case 'buttons':
    case 'template':
      return { type: response.type, id: response.id, text: response.text, ...quoted }
    case 'list':
      return { type: 'list', id: response.id, text: response.title, ...quoted }
    case 'native_flow':
      return {
        type: 'native_flow',
        ...(response.id ? { id: response.id } : {}),
        text: response.text,
        name: response.name,
        ...(response.params !== undefined ? { params: response.params } : {}),
        ...quoted,
      }
  }
}

/**
 * Converts a raw Baileys message into the internal representation.
 * Returns null for messages the bot should ignore (status updates,
 * newsletters, protocol messages, media-only messages, empty payloads).
 */
export function normalizeMessage(raw: WAMessage, clock: Clock): InternalMessage | null {
  const key = raw.key
  const remoteJid = key.remoteJid
  if (!remoteJid) return null
  if (remoteJid === 'status@broadcast' || remoteJid.endsWith('@newsletter')) return null

  const content = raw.message
  if (!content) return null
  if (content.protocolMessage || content.senderKeyDistributionMessage) return null

  const interactive = extractInteractive(raw)
  const text = extractText(content) ?? interactive?.text ?? null
  const media = hasMedia(content)
  if (text === null && !media && !interactive) return null

  const isGroup = isGroupJid(remoteJid)
  const primary = isGroup
    ? (key.participantAlt ?? key.participant ?? remoteJid)
    : (key.remoteJidAlt ?? remoteJid)
  const secondary = isGroup ? (key.participant ?? remoteJid) : remoteJid
  const senderJid = stripDeviceSuffix(primary)
  const senderAlt = stripDeviceSuffix(secondary)

  const contextInfo =
    content.extendedTextMessage?.contextInfo ??
    content.imageMessage?.contextInfo ??
    content.videoMessage?.contextInfo ??
    content.documentMessage?.contextInfo ??
    undefined

  const mentions = (contextInfo?.mentionedJid ?? []).map((jid) => stripDeviceSuffix(jid))
  const quotedId = contextInfo?.stanzaId ?? interactive?.quotedId
  const quotedSenderJid = contextInfo?.participant
    ? stripDeviceSuffix(contextInfo.participant)
    : undefined

  return {
    id: key.id ?? `${remoteJid}:${clock.now()}`,
    chatJid: remoteJid,
    senderJid,
    isGroup,
    fromMe: Boolean(key.fromMe),
    text,
    hasMedia: media,
    mentions,
    quotedId,
    quotedSenderJid,
    ...(senderAlt !== senderJid ? { senderAltJid: senderAlt } : {}),
    ...(interactive ? { interactive } : {}),
    timestamp: toMillis(raw.messageTimestamp) ?? clock.now(),
    receivedAt: clock.now(),
  }
}
