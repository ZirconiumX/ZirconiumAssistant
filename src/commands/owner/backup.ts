import { copyFile, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import type { Command } from '../types.js'

const BACKUP_DIR = join('data', 'backups')

export const backupCommand: Command = {
  name: 'backup',
  category: 'owner',
  permission: 'owner',
  description: 'Copy the SQLite database to a timestamped backup file.',
  async run(ctx) {
    if (ctx.config.databasePath === ':memory:') {
      await ctx.reply('Backups are not available for an in-memory database.')
      return
    }

    const target = join(BACKUP_DIR, `backup-${Math.floor(ctx.now() / 1000)}.db`)
    try {
      await mkdir(BACKUP_DIR, { recursive: true })
      await copyFile(ctx.config.databasePath, target)
    } catch (error) {
      ctx.logger.error({ err: error, target }, 'database backup failed')
      const reason = error instanceof Error ? error.message : String(error)
      await ctx.reply(`Backup failed: ${reason}`)
      return
    }

    await ctx.reply(`Backup created: ${target}`)
  },
}
