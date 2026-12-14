/** Minimal AI boundary. Concrete providers arrive in phase 5. */
export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export interface CompletionRequest {
  messages: ChatMessage[]
  model?: string
  maxTokens?: number
}

export interface CompletionResult {
  text: string
  promptTokens: number
  completionTokens: number
}

export interface AiProvider {
  complete(request: CompletionRequest): Promise<CompletionResult>
}
