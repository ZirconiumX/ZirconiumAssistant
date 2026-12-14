export interface ChatToolCall {
  id: string
  name: string
  /** Raw JSON arguments as returned by the model. */
  arguments: string
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant' | 'tool'
  content: string
  /** For tool results: the id of the tool call being answered. */
  toolCallId?: string
  /** For assistant messages that requested tools. */
  toolCalls?: ChatToolCall[]
}

export interface ToolDefinition {
  name: string
  description: string
  /** JSON schema of the arguments object. */
  parameters: Record<string, unknown>
}

export interface CompletionRequest {
  messages: ChatMessage[]
  model?: string
  maxTokens?: number
  tools?: ToolDefinition[]
}

export interface CompletionResult {
  text: string
  toolCalls: ChatToolCall[]
  promptTokens: number
  completionTokens: number
}

/** Boundary between the agent and an AI model provider. */
export interface AiProvider {
  complete(request: CompletionRequest): Promise<CompletionResult>
}
