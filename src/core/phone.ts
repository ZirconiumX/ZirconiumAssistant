/**
 * Normalizes a phone number for WhatsApp pairing: digits only, including the
 * country code. Returns null when the input cannot be a valid number.
 */
export function normalizePhoneNumber(input: string): string | null {
  const digits = input.replace(/\D/g, '')
  if (digits.length < 8 || digits.length > 15) return null
  return digits
}
