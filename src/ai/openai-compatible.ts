import OpenAI from 'openai'
import { ProviderError } from '../core/errors.js'
import type { AiProvider, CompletionRequest, CompletionResult } from './provider.js'

export interface OpenAiCompatibleOptions {
  baseUrl: string
  apiKey: string
  defaultModel: string
}

/** AiProvider backed by any OpenAI-compatible chat completions endpoint. */
export class OpenAiCompatibleProvider implements AiProvider {
  private readonly client: OpenAI

  constructor(private readonly options: OpenAiCompatibleOptions) {
    this.client = new OpenAI({ baseURL: options.baseUrl, apiKey: options.apiKey })
  }

  async complete(request: CompletionRequest): Promise<CompletionResult> {
    try {
      const response = await this.client.chat.completions.create({
        model: request.model ?? this.options.defaultModel,
        messages: request.messages,
        ...(request.maxTokens === undefined ? {} : { max_tokens: request.maxTokens }),
      })
      const choice = response.choices[0]
      return {
        text: choice?.message?.content ?? '',
        promptTokens: response.usage?.prompt_tokens ?? 0,
        completionTokens: response.usage?.completion_tokens ?? 0,
      }
    } catch (error) {
      throw new ProviderError('AI provider request failed.', { cause: error })
    }
  }
}
