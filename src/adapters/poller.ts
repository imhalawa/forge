import { type States, stateReader, type Unmapped } from '../state/vendor-states'
import type { Adapter, Ctx, Fact, Host, Pipelines, PrRef } from './adapter'
import type { RunRow, Store } from './store'

export type PollerParts = {
  store: Store
  adapters: Adapter[]
  host: Host
  pipelines: () => Promise<Pipelines>
  states: () => Promise<States>
  unmapped?: Unmapped
  owner: string
  now: () => number
  notify: (text: string, run: string) => void
}

export const LEASE = 'poll'
export const LEASE_SECONDS = 90

const pollable = (row: RunRow) => (row.registry.cleanup as { pruned?: boolean } | undefined)?.pruned !== true

const refsOf = (row: RunRow): PrRef[] =>
  row.registry.lanes
    .filter(l => l.prUrl && l.state !== 'dropped')
    .map(l => ({ url: l.prUrl!, run: row.key, repo: l.repo, facts: { ...row.facts[l.prUrl!] } }))

export const createPoller = (p: PollerParts) => {
  const lasting = new Map<string, { at: number; value: Promise<unknown> }>()
  const cycle = async (force = false): Promise<{ held: boolean; reads: number }> => {
    const lease = await p.store.lease(LEASE, p.owner, LEASE_SECONDS).catch(() => null)
    if (!lease?.held) return { held: false, reads: 0 }
    const rows = (await p.store.runs().catch(() => [] as RunRow[])).filter(pollable)
    const ctx: Ctx = { host: p.host, now: p.now(), pipelines: await p.pipelines().catch(() => ({})), read: stateReader(await p.states().catch(() => ({})), p.unmapped), fetched: new Set(), cache: new Map(), lasting }
    let reads = 0
    for (const row of rows) {
      for (const pr of refsOf(row)) {
        for (const a of p.adapters) {
          if (!a.applies(pr)) continue
          const last = pr.facts[a.id]
          const asked = row.refreshAt !== null && last !== undefined && row.refreshAt > last.readAt
          const due = force || asked || !last || ctx.now - last.readAt * 1000 >= a.next(last, pr, ctx.now)
          if (!due) continue
          const result = await a.read(pr, ctx).catch(() => ({ ok: false, why: 'unknown' }) as const)
          reads++
          const facet = result.ok ? result.facet : null
          const why = result.ok ? undefined : result.why
          const link = result.ok ? undefined : ('link' in result ? result.link : undefined)
          await p.store.factsPut(pr.url, a.id, facet, why, link).catch(() => undefined)
          const fresh: Fact = { facet: facet ?? last?.facet ?? null, readAt: ctx.now / 1000, ok: result.ok, why: why ?? null, link: link ?? null }
          pr.facts[a.id] = fresh
        }
      }
    }
    const events = await p.store.events().catch(() => [])
    for (const e of events) p.notify(e.text, e.run)
    if (events.length) await p.store.eventsSeen(events.map(e => e.id)).catch(() => undefined)
    return { held: true, reads }
  }

  const refresh = async () => {
    const rows = await p.store.runs().catch(() => [] as RunRow[])
    for (const row of rows.filter(pollable)) await p.store.refresh(row.key).catch(() => undefined)
    return cycle(true)
  }

  return { cycle, refresh }
}
