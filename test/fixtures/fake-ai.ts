import type { AiProvider, CompletionRequest, CompletionResult } from '../../src/ai/provider.js'

/** Deterministic AiProvider: records requests and returns canned responses in order. */
export class FakeAiProvider implements AiProvider {
  readonly calls: CompletionRequest[] = []
  private readonly responses: string[]

  constructor(responses: string[] = ['Hello from AI']) {
    this.responses = [...responses]
  }

  async complete(request: CompletionRequest): Promise<CompletionResult> {
    this.calls.push(request)
    const text = this.responses.shift() ?? 'ok'
    return { text, promptTokens: 10, completionTokens: 5 }
  }
}
