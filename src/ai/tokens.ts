/**
 * Rough token estimate used for windowing and summarization decisions.
 * About four characters per token for Latin-script languages. Actual usage
 * from the provider is recorded separately for accounting.
 */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4)
}
