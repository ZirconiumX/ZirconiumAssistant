export interface ParsedCommand {
  name: string
  args: string[]
  flags: Record<string, string>
}

/** Splits input into tokens, keeping quoted segments together. */
export function tokenize(input: string): string[] {
  const tokens: string[] = []
  const pattern = /"([^"]*)"|'([^']*)'|(\S+)/g
  let match: RegExpExecArray | null
  while ((match = pattern.exec(input)) !== null) {
    const token = match[1] ?? match[2] ?? match[3]
    if (token !== undefined) tokens.push(token)
  }
  return tokens
}

/**
 * Parses `/<name> [args...] [--flag value | --flag=value]`.
 * Returns null when the text is not a command.
 */
export function parseCommand(text: string, prefix: string): ParsedCommand | null {
  const trimmed = text.trimStart()
  if (!trimmed.startsWith(prefix)) return null

  const body = trimmed.slice(prefix.length).trim()
  if (body.length === 0) return null

  const [first, ...rest] = tokenize(body)
  if (!first) return null

  const args: string[] = []
  const flags: Record<string, string> = {}

  for (let i = 0; i < rest.length; i++) {
    const token = rest[i]
    if (token === undefined) continue

    if (token.startsWith('--') && token.length > 2) {
      const equals = token.indexOf('=')
      if (equals !== -1) {
        flags[token.slice(2, equals).toLowerCase()] = token.slice(equals + 1)
        continue
      }
      const key = token.slice(2).toLowerCase()
      const next = rest[i + 1]
      if (next !== undefined && !next.startsWith('--')) {
        flags[key] = next
        i++
      } else {
        flags[key] = 'true'
      }
      continue
    }

    args.push(token)
  }

  return { name: first.toLowerCase(), args, flags }
}
