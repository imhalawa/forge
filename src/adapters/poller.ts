import { type States, stateReader, type Unmapped } from '../state/vendor-states'
import type { Adapter, Ctx, Fact, Host, Pipelines, PrRef } from './adapter'
import type { RunRow, Store } from './store'

export type PollerParts = {
  store: Pick<Store, 'runs' | 'factsPut'>
  adapters: Adapter[]
  host: Host
  pipelines: () => Promise<Pipelines>
  states: () => Promise<States>
  unmapped?: Unmapped
  now: () => number
}

const isCleanedUp = (row: RunRow) => (row.registry.cleanup as { pruned?: boolean } | undefined)?.pruned === true

const refsOf = (row: RunRow): PrRef[] =>
  row.registry.lanes
    .filter(lane => lane.prUrl && lane.state !== 'dropped')
    .map(lane => ({ url: lane.prUrl!, run: row.key, repo: lane.repo, facts: { ...row.facts[lane.prUrl!] } }))

export const createPoller = (pollerParts: PollerParts) => {
  const lasting = new Map<string, { at: number; value: Promise<unknown> }>()
  let running: Promise<{ reads: number }> | undefined
  const read = async (force: boolean): Promise<{ reads: number }> => {
    const rows = await pollerParts.store.runs().catch(() => [] as RunRow[])
    const context: Ctx = { host: pollerParts.host, now: pollerParts.now(), pipelines: await pollerParts.pipelines().catch(() => ({})), read: stateReader(await pollerParts.states().catch(() => ({})), pollerParts.unmapped), fetched: new Set(), cache: new Map(), lasting }
    let reads = 0
    for (const row of rows) {
      for (const pullRequest of refsOf(row)) {
        if (isCleanedUp(row) && Object.values(pullRequest.facts).every(fact => fact?.ok)) continue
        for (const adapter of pollerParts.adapters) {
          if (!adapter.applies(pullRequest)) continue
          const last = pullRequest.facts[adapter.id]
          const asked = row.refreshAt !== null && last !== undefined && row.refreshAt > last.readAt
          const due = force || asked || !last || context.now - last.readAt * 1000 >= adapter.next(last, pullRequest, context.now)
          if (!due) continue
          const result = await adapter.read(pullRequest, context).catch(() => ({ ok: false, why: 'unknown' }) as const)
          reads++
          const facet = result.ok ? result.facet : null
          const why = result.ok ? undefined : result.why
          const link = result.ok ? undefined : ('link' in result ? result.link : undefined)
          await pollerParts.store.factsPut(pullRequest.url, adapter.id, facet, why, link).catch(() => undefined)
          const fresh: Fact = { facet: facet ?? last?.facet ?? null, readAt: context.now / 1000, ok: result.ok, why: why ?? null, link: link ?? null }
          pullRequest.facts[adapter.id] = fresh
        }
      }
    }
    return { reads }
  }

  const cycle = async (force = false): Promise<{ reads: number }> => {
    while (running) await running
    running = read(force).finally(() => { running = undefined })
    return running
  }

  return { cycle, refresh: () => cycle(true) }
}
