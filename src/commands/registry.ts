import type { Command, CommandCategory } from './types.js'

/** Command lookup by primary name and aliases. */
export class CommandRegistry {
  private readonly byName = new Map<string, Command>()
  private readonly unique = new Set<Command>()

  register(command: Command): void {
    for (const name of [command.name, ...(command.aliases ?? [])]) {
      const key = name.toLowerCase()
      const existing = this.byName.get(key)
      if (existing) {
        throw new Error(`Command name "${key}" is already registered by "${existing.name}".`)
      }
      this.byName.set(key, command)
    }
    this.unique.add(command)
  }

  resolve(name: string): Command | undefined {
    return this.byName.get(name.toLowerCase())
  }

  all(): Command[] {
    return [...this.unique].sort((a, b) => a.name.localeCompare(b.name))
  }

  byCategory(category: CommandCategory): Command[] {
    return this.all().filter((command) => command.category === category)
  }
}

export function createRegistry(commands: Command[]): CommandRegistry {
  const registry = new CommandRegistry()
  for (const command of commands) registry.register(command)
  return registry
}
