import { describe, expect, it } from 'vitest'
import { parseCommand, tokenize } from '../../src/pipeline/parser.js'

describe('parseCommand', () => {
  it('returns null for plain text', () => {
    expect(parseCommand('hello', '/')).toBeNull()
  })

  it('returns null for a bare prefix', () => {
    expect(parseCommand('/', '/')).toBeNull()
  })

  it('parses the command name and arguments', () => {
    expect(parseCommand('/remind 10m buy milk', '/')).toEqual({
      name: 'remind',
      args: ['10m', 'buy', 'milk'],
      flags: {},
    })
  })

  it('lowercases the command name', () => {
    expect(parseCommand('/PING', '/')).toMatchObject({ name: 'ping' })
  })

  it('keeps quoted arguments together', () => {
    expect(parseCommand('/ask "what is sqlite"', '/')?.args).toEqual(['what is sqlite'])
  })

  it('parses boolean and inline flags', () => {
    expect(parseCommand('/broadcast hello --dry --chat=123', '/')).toEqual({
      name: 'broadcast',
      args: ['hello'],
      flags: { dry: 'true', chat: '123' },
    })
  })

  it('consumes the next token as a flag value', () => {
    expect(parseCommand('/model --name gpt-5', '/')?.flags).toEqual({ name: 'gpt-5' })
  })

  it('respects a custom prefix', () => {
    expect(parseCommand('!ping', '!')?.name).toBe('ping')
    expect(parseCommand('!ping', '/')).toBeNull()
  })

  it('tolerates leading whitespace', () => {
    expect(parseCommand('   /ping', '/')?.name).toBe('ping')
  })
})

describe('tokenize', () => {
  it('keeps quoted segments together', () => {
    expect(tokenize(`a "b c" 'd e' f`)).toEqual(['a', 'b c', 'd e', 'f'])
  })
})
