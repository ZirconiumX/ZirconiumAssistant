import { useMultiFileAuthState } from '@whiskeysockets/baileys'
import { chmod, mkdir } from 'node:fs/promises'

/**
 * Loads the Baileys multi-file auth state, making sure the directory exists
 * with restrictive permissions (it contains the session credentials).
 */
export async function loadAuthState(directory: string) {
  await mkdir(directory, { recursive: true, mode: 0o700 })
  await chmod(directory, 0o700).catch(() => {})
  return useMultiFileAuthState(directory)
}
