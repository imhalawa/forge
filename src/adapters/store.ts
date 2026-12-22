import type { ChatReport, JiraSource, Registry, TestRuns, TrackedItem } from '../../types'
import type { TestResult } from './tests/runner'
import type { Fact } from './adapter'

type Raw = { content: { type: string; text?: string }[]; isError?: boolean }
export type Mcp = {
  call: (server: string, tool: string, argumentList?: Record<string, unknown>) => Promise<Raw>
}

const SERVERS = ['plugin:forge:forge', 'forge']
let known: string | undefined

export const callStore = async (mcp: Mcp, tool: string, argumentList?: Record<string, unknown>): Promise<unknown> => {
  let failure: unknown
  for (const server of new Set(known ? [known, ...SERVERS] : SERVERS)) {
    let raw: Raw
    try {
      raw = await mcp.call(server, tool, argumentList)
    } catch (error) {
      failure = error
      continue
    }
    const text = raw.content.find(cell => cell.type === 'text')?.text
    if (raw.isError) { known = server; throw new Error(text ?? `${tool} failed`) }
    if (text === undefined) { known = server; return null }
    try {
      const value = JSON.parse(text)
      known = server
      return value
    } catch {
      failure = new Error(`${server} answered: ${text.slice(0, 200)}`)
    }
  }
  throw failure instanceof Error ? failure : new Error('the forge store is not running')
}

export type Call = (tool: string, argumentList?: Record<string, unknown>) => Promise<unknown>

type Fetch = (url: string, init: { method: string; body: string; socketPath: string; timeoutMs: number }) => Promise<{ ok: boolean; text: string }>

const DIRECT_TIMEOUT_MS = 120_000

export class StoreRefusal extends Error {}

export const callServer = async (fetch: Fetch, socketPath: string, tool: string, argumentList?: Record<string, unknown>): Promise<unknown> => {
  const response = await fetch('http://forge/rpc', {
    method: 'POST', socketPath, timeoutMs: DIRECT_TIMEOUT_MS,
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: tool, arguments: argumentList ?? {} } }),
  })
  if (!response.ok) throw new Error(`the forge server answered ${response.text.slice(0, 200)}`)
  const reply = JSON.parse(response.text) as { result?: Raw; error?: { message?: string } }
  if (!reply.result) throw new StoreRefusal(reply.error?.message ?? `${tool} failed`)
  const text = reply.result.content.find(cell => cell.type === 'text')?.text
  if (reply.result.isError) throw new StoreRefusal(text ?? `${tool} failed`)
  return text === undefined ? null : JSON.parse(text)
}

export type RunRow = {
  key: string
  mtimeMs: number
  registry: Registry
  facts: Record<string, Record<string, Fact>>
  tests?: TestRuns
  live: string[]
  refreshAt: number | null
}
export type StoreEvent = { id: number; run: string; kind: string; text: string }
export type Lease = { held: boolean; owner: string; until: number }

export type Store = ReturnType<typeof storeOver>

export const storeOver = (call: Call) => ({
  runs: async (): Promise<RunRow[]> => {
    const stamps = await call('run_stamps') as { key: string; mtimeMs: number }[]
    return Promise.all(stamps.map(async ({ key, mtimeMs }) => ({ key, mtimeMs, ...(await call('status', { key }) as Omit<RunRow, 'key' | 'mtimeMs'>) })))
  },
  factsPut: (url: string, adapter: string, facet: unknown, why?: string, link?: string) =>
    call('facts_put', facet === null || facet === undefined
      ? { pr_url: url, adapter, ok: false, ...(why ? { why } : {}), ...(link ? { link } : {}) }
      : { pr_url: url, adapter, facet, ok: true }),
  events: () => call('events') as Promise<StoreEvent[]>,
  eventsSeen: (ids: number[]) => call('events_seen', { ids }),
  lease: (name: string, owner: string, ttl: number, take = false) => call('lease', { name, owner, ttl, ...(take ? { take } : {}) }) as Promise<Lease>,
  refresh: (key: string) => call('refresh', { key }),
  pollNow: () => call('poll_now') as Promise<{ reads: number }>,
  eventsTake: () => call('events_take') as Promise<StoreEvent[]>,
  sessionSeen: (session: { id: string; cwd: string; branch?: string; ticket?: string }) =>
    call('session_seen', Object.fromEntries(Object.entries(session).filter(([, value]) => value !== undefined))),
  jiraPut: (share: { source?: unknown; site?: string; items: unknown[] }) => call('jira_put', share),
  webLink: (target: { session: string; worktree?: string; run?: string }) => call('web_link', target) as Promise<{ command: string[] }>,
  chatPut: (report: ChatReport) => call('chat_put', report),
  reviewPrompts: (session: string) => call('review_prompts', { session }) as Promise<{ id: string; text: string }[]>,
  reviewPromptDone: (id: string, isAccepted: boolean) => call('review_prompt_done', { id, accepted: isAccepted }),
  jiraGet: () => call('jira_get') as Promise<{ source?: JiraSource; site?: string; items: Record<string, TrackedItem> }>,
  testsPut: (key: string, pullRequest: string, results: TestResult[], agent?: string) =>
    call('tests_put', { key, pr: pullRequest, results, ...(agent ? { agent } : {}) }),
})
