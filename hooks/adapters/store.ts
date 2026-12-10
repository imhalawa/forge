import type { Registry } from '../../types'
import type { Fact } from './adapter'

// What a tool result looks like from `$.mcp.call`.
type Raw = { content: { type: string; text?: string }[]; isError?: boolean }
export type Mcp = {
  call: (server: string, tool: string, args?: Record<string, unknown>) => Promise<Raw>
}

// The engine lists a plugin's own server as `plugin:forge:forge`; the plain name is the fallback.
const SERVERS = ['plugin:forge:forge', 'forge']
let known: string | undefined

// One store tool, its first text block read as JSON. A tool error throws its text; no server answering throws too.
export const callStore = async (mcp: Mcp, tool: string, args?: Record<string, unknown>): Promise<unknown> => {
  let failure: unknown
  for (const server of new Set(known ? [known, ...SERVERS] : SERVERS)) {
    let raw: Raw
    try {
      raw = await mcp.call(server, tool, args)
    } catch (error) {
      failure = error
      continue
    }
    const text = raw.content.find(c => c.type === 'text')?.text
    if (raw.isError) { known = server; throw new Error(text ?? `${tool} failed`) }
    if (text === undefined) { known = server; return null }
    // The engine can answer for a server that is not there with plain error text; that name is not the store.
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

export type Call = (tool: string, args?: Record<string, unknown>) => Promise<unknown>

export type RunRow = {
  key: string
  mtimeMs: number
  registry: Registry
  facts: Record<string, Record<string, Fact>>
  live: string[]
  refreshAt: number | null
}
export type StoreEvent = { id: number; run: string; kind: string; text: string }
export type Lease = { held: boolean; owner: string; until: number }

export type Store = ReturnType<typeof storeOver>

export const storeOver = (call: Call) => ({
  // One answer per run: the engine refuses a tool result past its size limit, and every run in one answer passes it.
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
  lease: (name: string, owner: string, ttl: number) => call('lease', { name, owner, ttl }) as Promise<Lease>,
  refresh: (key: string) => call('refresh', { key }),
})
