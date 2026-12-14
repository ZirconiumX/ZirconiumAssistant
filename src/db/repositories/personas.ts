import type { PersonaRecord } from '../records.js'
import type { DatabaseHandle } from '../types.js'

interface PersonaRow {
  id: number
  name: string
  system_prompt: string
  created_at: number
}

function mapRow(row: PersonaRow): PersonaRecord {
  return { id: row.id, name: row.name, systemPrompt: row.system_prompt, createdAt: row.created_at }
}

export class PersonaRepository {
  constructor(private readonly db: DatabaseHandle) {}

  create(name: string, systemPrompt: string, now: number): PersonaRecord {
    const result = this.db
      .prepare('INSERT INTO personas (name, system_prompt, created_at) VALUES (?, ?, ?)')
      .run(name, systemPrompt, now)
    return { id: Number(result.lastInsertRowid), name, systemPrompt, createdAt: now }
  }

  findById(id: number): PersonaRecord | undefined {
    const row = this.db.prepare('SELECT * FROM personas WHERE id = ?').get(id) as PersonaRow | undefined
    return row ? mapRow(row) : undefined
  }

  findByName(name: string): PersonaRecord | undefined {
    const row = this.db.prepare('SELECT * FROM personas WHERE name = ?').get(name) as PersonaRow | undefined
    return row ? mapRow(row) : undefined
  }

  list(): PersonaRecord[] {
    return (this.db.prepare('SELECT * FROM personas ORDER BY name').all() as PersonaRow[]).map(mapRow)
  }

  /** Returns the persona with this name, creating it when missing. */
  ensure(name: string, systemPrompt: string, now: number): PersonaRecord {
    return this.findByName(name) ?? this.create(name, systemPrompt, now)
  }
}
