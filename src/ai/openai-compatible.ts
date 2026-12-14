import OpenAI from 'openai'
import type { ChatCompletionMessageParam } from 'openai/resources/chat/completions'
import { ProviderError } from '../core/errors.js'
import type {
  AiProvider,
  ChatMessage,
  CompletionRequest,
  CompletionResult,
  ToolDefinition,
} from './provider.js'

export interface OpenAiCompatibleOptions {
  baseUrl: string
  apiKey: string
  defaultModel: string
}

function toOpenAiMessage(message: ChatMessage): ChatCompletionMessageParam {
  if (message.role === 'tool') {
    return { role: 'tool', content: message.content, tool_call_id: message.toolCallId ?? '' }
  }
  if (message.role === 'assistant' && message.toolCalls && message.toolCalls.length > 0) {
    return {
      role: 'assistant',
      content: message.content || null,
      tool_calls: message.toolCalls.map((call) => ({
        id: call.id,
        type: 'function',
        function: { name: call.name, arguments: call.arguments },
      })),
    }
  }
  if (message.role === 'assistant') {
    return { role: 'assistant', content: message.content }
  }
  return { role: message.role, content: message.content }
}

function toOpenAiTool(tool: ToolDefinition) {
  return {
    type: 'function' as const,
    function: {
      name: tool.name,
      description: tool.description,
      parameters: tool.parameters,
    },
  }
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
        messages: request.messages.map(toOpenAiMessage),
        ...(request.maxTokens === undefined ? {} : { max_tokens: request.maxTokens }),
        ...(request.tools && request.tools.length > 0
          ? { tools: request.tools.map(toOpenAiTool) }
          : {}),
      })
      const choice = response.choices[0]
      return {
        text: choice?.message?.content ?? '',
        toolCalls: (choice?.message?.tool_calls ?? []).flatMap((call) =>
          call.type === 'function'
            ? [{ id: call.id, name: call.function.name, arguments: call.function.arguments }]
            : [],
        ),
        promptTokens: response.usage?.prompt_tokens ?? 0,
        completionTokens: response.usage?.completion_tokens ?? 0,
      }
    } catch (error) {
      throw new ProviderError('AI provider request failed.', { cause: error })
    }
  }
}
