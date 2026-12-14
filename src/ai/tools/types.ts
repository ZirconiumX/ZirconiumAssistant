import type { ChatRecord } from '../../db/records.js'
import type { InternalMessage } from '../../whatsapp/types.js'

export interface AgentToolContext {
  chat: ChatRecord
  senderJid: string
  isOwner: boolean
  message: InternalMessage
  /** Runs a bot command on behalf of the sender and returns its captured output. */
  invokeCommand: (name: string, args: string[]) => Promise<string>
}

export type ToolOutcome =
  | { status: 'ok'; result: string }
  | { status: 'error'; result: string }
  /** The tool needs the user's confirmation before it can run. */
  | { status: 'confirm'; description: string; execute: () => Promise<string> }

export interface AgentTool {
  name: string
  description: string
  /** JSON schema of the arguments object. */
  parameters: Record<string, unknown>
  run(args: Record<string, unknown>, ctx: AgentToolContext): Promise<ToolOutcome>
}

export function ok(result: string): ToolOutcome {
  return { status: 'ok', result }
}

export function fail(result: string): ToolOutcome {
  return { status: 'error', result }
}
