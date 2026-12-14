import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { silentLogger } from '../../src/core/logger.js'
import { openDatabase } from '../../src/db/index.js'
import { migrations } from '../../src/db/migrations.js'
import { createRepositories } from '../../src/db/repositories/index.js'

describe('database', () => {
  it('applies migrations and supports the repositories', () => {
    const logger = silentLogger()
    const db = openDatabase(':memory:', logger)
    const repos = createRepositories(db)
    const now = 1000

    const chat = repos.chats.getOrCreate('123@s.whatsapp.net', 'dm', now, { aiMode: true })
    expect(chat.aiMode).toBe(true)
    repos.chats.setAiMode(chat.jid, false, now + 1)
    expect(repos.chats.find(chat.jid)?.aiMode).toBe(false)
    expect(repos.chats.count()).toBe(1)
    expect(repos.chats.listAll()).toHaveLength(1)

    repos.users.upsert('123@s.whatsapp.net', 'Alice', now)
    repos.users.upsert('123@s.whatsapp.net', null, now + 1)
    expect(repos.users.find('123@s.whatsapp.net')?.name).toBe('Alice')
    expect(repos.users.count()).toBe(1)

    const persona = repos.personas.ensure('zircon', 'Be nice.', now)
    expect(repos.personas.findByName('zircon')?.id).toBe(persona.id)
    expect(repos.personas.ensure('zircon', 'Other prompt', now)).toEqual(persona)
    expect(repos.personas.list()).toHaveLength(1)

    repos.settings.set('model', 'gpt-4o-mini')
    expect(repos.settings.get('model')).toBe('gpt-4o-mini')
    repos.settings.delete('model')
    expect(repos.settings.get('model')).toBeUndefined()

    db.close()
  })

  it('reopens an existing database without re-applying migrations', () => {
    const dir = mkdtempSync(join(tmpdir(), 'zirconium-db-'))
    const file = join(dir, 'test.db')
    const logger = silentLogger()

    try {
      const first = openDatabase(file, logger)
      first.close()

      const second = openDatabase(file, logger)
      const applied = second.prepare('SELECT COUNT(*) AS count FROM migrations').get() as { count: number }
      expect(applied.count).toBe(migrations.length)
      second.close()
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
