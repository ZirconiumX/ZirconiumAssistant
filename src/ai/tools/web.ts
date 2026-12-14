import { fail, ok, type AgentTool, type AgentToolDeps } from './types.js'

const SEARCH_TIMEOUT_MS = 10_000
const MAX_SEARCH_RESULTS = 5
const MAX_PAGE_BYTES = 100_000
const MAX_TOOL_OUTPUT = 4000
const MAX_RESEARCH_RESULTS = 3
const RESEARCH_EXCERPT_CHARS = 800

interface SearchResult {
  title: string
  url: string
  content: string
}

const PRIVATE_IPV4_PATTERNS = [
  /^10\./,
  /^127\./,
  /^0\./,
  /^169\.254\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
]

/**
 * Allows only public http(s) URLs. This blocks obvious SSRF targets
 * (localhost, private ranges, .local) without resolving DNS.
 */
export function assertPublicUrl(raw: string): URL {
  const url = new URL(raw)
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('only http(s) URLs are supported')
  }
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '')
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local')) {
    throw new Error('local URLs are not allowed')
  }
  if (PRIVATE_IPV4_PATTERNS.some((pattern) => pattern.test(host))) {
    throw new Error('private network URLs are not allowed')
  }
  if (host === '::1' || host.startsWith('fe80:') || host.startsWith('fc') || host.startsWith('fd')) {
    throw new Error('private network URLs are not allowed')
  }
  return url
}

async function readLimited(response: Response, limit: number): Promise<string> {
  if (!response.body) return (await response.text()).slice(0, limit)
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let text = ''
  let received = 0
  try {
    while (received < limit) {
      const { done, value } = await reader.read()
      if (done) break
      received += value.length
      text += decoder.decode(value, { stream: true })
    }
  } finally {
    await reader.cancel().catch(() => {})
  }
  return text.slice(0, limit)
}

export function htmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, ' ')
    .trim()
}

async function fetchPage(rawUrl: string): Promise<{ url: string; text: string }> {
  const url = assertPublicUrl(rawUrl)
  const response = await fetch(url, {
    signal: AbortSignal.timeout(SEARCH_TIMEOUT_MS),
    redirect: 'follow',
    headers: { 'user-agent': 'ZirconiumAssistant/0.1' },
  })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)

  const contentType = response.headers.get('content-type') ?? ''
  if (!/text\/|application\/json|application\/xml/i.test(contentType)) {
    throw new Error(`unsupported content type: ${contentType || 'unknown'}`)
  }

  const raw = await readLimited(response, MAX_PAGE_BYTES)
  const text = /html/i.test(contentType) ? htmlToText(raw) : raw
  return { url: response.url || url.toString(), text: text.slice(0, MAX_TOOL_OUTPUT) }
}

async function searchWeb(searchUrl: string, query: string): Promise<SearchResult[]> {
  const url = new URL(searchUrl)
  url.searchParams.set('q', query)
  url.searchParams.set('format', 'json')

  const response = await fetch(url, { signal: AbortSignal.timeout(SEARCH_TIMEOUT_MS) })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)

  const data = (await response.json()) as {
    results?: Array<{ title?: string; url?: string; content?: string }>
  }
  return (data.results ?? [])
    .filter((result): result is { title?: string; url: string; content?: string } => Boolean(result.url))
    .slice(0, MAX_SEARCH_RESULTS)
    .map((result) => ({
      title: result.title ?? '(untitled)',
      url: result.url,
      content: result.content ?? '',
    }))
}

export function fetchUrlTool(): AgentTool {
  return {
    name: 'fetch_url',
    description: 'Fetch a web page and return its readable text. Only public http(s) URLs are allowed.',
    parameters: {
      type: 'object',
      properties: { url: { type: 'string', description: 'Page URL' } },
      required: ['url'],
      additionalProperties: false,
    },
    async run(args) {
      const raw = typeof args.url === 'string' ? args.url.trim() : ''
      if (!raw) return fail('url is required')
      try {
        const page = await fetchPage(raw)
        return ok(`${page.url}\n\n${page.text}`)
      } catch (error) {
        return fail(`Could not fetch the page: ${error instanceof Error ? error.message : 'unknown error'}`)
      }
    },
  }
}

export function webSearchTool(deps: AgentToolDeps, searchUrl: string): AgentTool {
  return {
    name: 'web_search',
    description: 'Search the web and return the top results with titles, URLs and snippets.',
    parameters: {
      type: 'object',
      properties: { query: { type: 'string', description: 'Search query' } },
      required: ['query'],
      additionalProperties: false,
    },
    async run(args) {
      const query = typeof args.query === 'string' ? args.query.trim() : ''
      if (!query) return fail('query is required')

      try {
        const results = await searchWeb(searchUrl, query)
        if (results.length === 0) return ok('No results.')
        return ok(
          results
            .map(
              (result, index) =>
                `${index + 1}. ${result.title}\n${result.url}\n${result.content}`.trim(),
            )
            .join('\n\n'),
        )
      } catch (error) {
        deps.logger.warn({ err: error, query }, 'web search failed')
        return fail('Web search failed.')
      }
    },
  }
}

export function researchWebTool(deps: AgentToolDeps, searchUrl: string): AgentTool {
  return {
    name: 'research_web',
    description:
      'Search the web and read the top results. Returns excerpts with sources, useful for deeper questions.',
    parameters: {
      type: 'object',
      properties: { query: { type: 'string', description: 'Research question' } },
      required: ['query'],
      additionalProperties: false,
    },
    async run(args) {
      const query = typeof args.query === 'string' ? args.query.trim() : ''
      if (!query) return fail('query is required')

      try {
        const results = await searchWeb(searchUrl, query)
        if (results.length === 0) return ok('No results.')

        const sections: string[] = [`Results for: ${query}`]
        for (const result of results.slice(0, MAX_RESEARCH_RESULTS)) {
          sections.push(`\n## ${result.title}\n${result.url}\n${result.content}`)
          try {
            const page = await fetchPage(result.url)
            sections.push(`Excerpt:\n${page.text.slice(0, RESEARCH_EXCERPT_CHARS)}`)
          } catch {
            sections.push('(page could not be fetched)')
          }
        }
        return ok(sections.join('\n').slice(0, MAX_TOOL_OUTPUT))
      } catch (error) {
        deps.logger.warn({ err: error, query }, 'web research failed')
        return fail('Web research failed.')
      }
    },
  }
}
