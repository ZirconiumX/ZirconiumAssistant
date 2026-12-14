const DEFAULT_SERVER = 's.whatsapp.net'

/**
 * Removes the device suffix from a JID: `628123:4@s.whatsapp.net` becomes
 * `628123@s.whatsapp.net`.
 */
export function stripDeviceSuffix(jid: string): string {
  const at = jid.indexOf('@')
  if (at === -1) return jid
  const user = jid.slice(0, at)
  const server = jid.slice(at + 1)
  const baseUser = user.split(':')[0] ?? user
  return server ? `${baseUser}@${server}` : baseUser
}

/**
 * Normalizes a JID or a bare phone number into a WhatsApp JID.
 * Returns an empty string when the input contains no usable number.
 */
export function normalizeJid(input: string): string {
  const trimmed = input.trim()
  if (!trimmed) return ''
  if (trimmed.includes('@')) {
    const [user = '', server = ''] = trimmed.toLowerCase().split('@')
    const baseUser = user.split(':')[0] ?? user
    return server ? `${baseUser}@${server}` : baseUser
  }
  const digits = trimmed.replace(/\D/g, '')
  return digits ? `${digits}@${DEFAULT_SERVER}` : ''
}

export function isGroupJid(jid: string): boolean {
  return jid.endsWith('@g.us')
}
