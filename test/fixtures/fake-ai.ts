import type {
  AiProvider,
  ChatToolCall,
  CompletionRequest,
  CompletionResult,
} from '../../src/ai/provider.js'

export type FakeResponse = string | { text?: string; toolCalls?: ChatToolCall[] }

/** Deterministic AiProvider: records requests and returns scripted responses in order. */
export class FakeAiProvider implements AiProvider {
  readonly calls: CompletionRequest[] = []
  private readonly responses: FakeResponse[]

  constructor(responses: FakeResponse[] = ['Hello from AI']) {
    this.responses = [...responses]
  }

  async complete(request: CompletionRequest): Promise<CompletionResult> {
    this.calls.push(request)
    const response = this.responses.shift() ?? 'ok'
    const normalized = typeof response === 'string' ? { text: response } : response
    return {
      text: normalized.text ?? '',
      toolCalls: normalized.toolCalls ?? [],
      promptTokens: 10,
      completionTokens: 5,
    }
  }
}
