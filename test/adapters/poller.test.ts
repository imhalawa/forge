import { expect, test } from 'claude-code/testing'

import type { Adapter, Fact, PrRef, Result } from '../../src/adapters/adapter'
import { createPoller } from '../../src/adapters/poller'
import type { RunRow, Store, StoreEvent } from '../../src/adapters/store'

const NOW = 1_000_000
const lane = (id: string, prUrl: string | null, state = 'merged') => ({ id, pr: 'S1·1', subTask: 'PROJ-2', branch: 'b', base: 'main', state, prUrl, repo: '/w/r' })
const run = (over: Partial<RunRow> = {}, lanes = [lane('wt-1', 'https://github.com/o/r/pull/1')]): RunRow =>
  ({ key: 'PROJ-1', mtimeMs: 1, registry: { parent: 'PROJ-1', lanes } as never, facts: {}, live: [], refreshAt: null, ...over })
const fact = (age: number, facet: unknown = {}): Fact => ({ facet, readAt: NOW - age, ok: true, why: null })

const fake = (rows: RunRow[], options: { held?: boolean; events?: StoreEvent[] } = {}) => {
  const log: unknown[][] = []
  const store: Store = {
    runs: async () => rows,
    factsPut: async (url, adapter, facet, why, link) => { log.push(['put', url, adapter, facet, why]); if (link) log.push(['link', url, adapter, link]) },
    events: async () => options.events ?? [],
    eventsSeen: async ids => { log.push(['seen', ids]) },
    lease: async (_name, _owner, _ttl, take) => { if (take) log.push(['take']); return { held: take || (options.held ?? true), owner: 'x', until: 0 } },
    refresh: async key => { log.push(['refresh', key]) },
    testsPut: async () => null,
  }
  return { store, log }
}

const adapter = (id: string, answer: Result<unknown> | (() => Result<unknown>), next = () => 0, applies = () => true) => {
  const seen: PrRef[] = []
  const adapter: Adapter = {
    id, applies, next,
    read: async pullRequest => { seen.push(pullRequest); return typeof answer === 'function' ? answer() : answer },
  }
  return { a: adapter, seen }
}

const make = (rows: RunRow[], adapters: Adapter[], options: Parameters<typeof fake>[1] = {}, notify: (track: string, key: string) => void = () => {}) => {
  const fill = fake(rows, options)
  const poller = createPoller({
    store: fill.store, adapters, owner: 'me', now: () => NOW * 1000, notify,
    host: { run: async () => ({ exitCode: 0, stdout: '' }), fetch: async () => ({ status: 200, ok: true, text: '' }), token: async () => undefined },
    pipelines: async () => ({}),
    states: async () => ({}),
  })
  return { ...fill, poller }
}

test('only the session that holds the lease reads', async () => {
  const { a, seen } = adapter('github', { ok: true, facet: { x: 1 } })
  const { poller, log } = make([run()], [a], { held: false })
  expect(await poller.cycle()).toEqual({ held: false, reads: 0 })
  expect(seen).toEqual([])
  expect(log).toEqual([])
})

test('a Refresh press takes the lease and reads, even in a session that did not hold it', async () => {
  const { a, seen } = adapter('github', { ok: true, facet: { x: 1 } }, () => Infinity)
  const { poller, log } = make([run()], [a], { held: false })
  expect(await poller.refresh()).toEqual({ held: true, reads: 1 })
  expect(seen).toHaveLength(1)
  expect(log).toContainEqual(['take'])
})

test('a store that is down is a cycle with nothing read, not a crash', async () => {
  const { a } = adapter('github', { ok: true, facet: {} })
  const down = { ...fake([run()]).store, lease: async () => { throw new Error('down') } }
  const poller = createPoller({ store: down, adapters: [a], owner: 'me', now: () => NOW * 1000, notify: () => {}, host: {} as never, pipelines: async () => ({}), states: async () => ({}) })
  expect(await poller.cycle()).toEqual({ held: false, reads: 0 })
})

test('each PR of each run is read by each adapter that applies, and the fact is stored', async () => {
  const { a } = adapter('github', { ok: true, facet: { ci: 'passing' } })
  const { poller, log } = make([run()], [a])
  expect(await poller.cycle()).toEqual({ held: true, reads: 1 })
  expect(log).toContainEqual(['put', 'https://github.com/o/r/pull/1', 'github', { ci: 'passing' }, undefined])
})

test('a dropped lane, a lane with no PR, and a finished run are left alone', async () => {
  const { a, seen } = adapter('github', { ok: true, facet: {} })
  const rows = [
    run({}, [lane('wt-1', 'https://github.com/o/r/pull/1', 'dropped'), lane('wt-2', null, 'building')]),
    run({ key: 'PROJ-9', registry: { parent: 'PROJ-9', lanes: [lane('wt-1', 'https://github.com/o/r/pull/9')], cleanup: { pruned: true } } as never }),
  ]
  await make(rows, [a]).poller.cycle()
  expect(seen).toEqual([])
})

test('a fact that is fresh enough is not read again; a stale one is', async () => {
  const url = 'https://github.com/o/r/pull/1'
  const { a, seen } = adapter('github', { ok: true, facet: {} }, () => 60_000)
  await make([run({ facts: { [url]: { github: fact(10) } } })], [a]).poller.cycle()
  expect(seen).toHaveLength(0)
  await make([run({ facts: { [url]: { github: fact(61) } } })], [a]).poller.cycle()
  expect(seen).toHaveLength(1)
})

test('a fact an adapter says is final is never read again, unless forced', async () => {
  const url = 'https://github.com/o/r/pull/1'
  const { a, seen } = adapter('github', { ok: true, facet: {} }, () => Infinity)
  const row = run({ facts: { [url]: { github: fact(99999) } } })
  await make([row], [a]).poller.cycle()
  expect(seen).toHaveLength(0)
  await make([row], [a]).poller.cycle(true)
  expect(seen).toHaveLength(1)
})

test('a refresh request newer than the fact makes it due at once', async () => {
  const url = 'https://github.com/o/r/pull/1'
  const { a, seen } = adapter('github', { ok: true, facet: {} }, () => 600_000)
  await make([run({ facts: { [url]: { github: fact(10) } }, refreshAt: NOW - 5 })], [a]).poller.cycle()
  expect(seen).toHaveLength(1)
})

test('a later adapter sees what an earlier one just read', async () => {
  const first = adapter('github', { ok: true, facet: { mergeCommit: 'abc' } })
  const second = adapter('teamcity', { ok: true, facet: { tracks: [] } })
  await make([run()], [first.a, second.a]).poller.cycle()
  expect((second.seen[0]!.facts.github!.facet as { mergeCommit: string }).mergeCommit).toBe('abc')
})

test('an adapter that does not apply to a PR is not asked', async () => {
  const { a, seen } = adapter('teamcity', { ok: true, facet: {} }, () => 0, () => false)
  await make([run()], [a]).poller.cycle()
  expect(seen).toEqual([])
})

test('a failed read hands its link to the store, and the next read already has it', async () => {
  const bad = adapter('teamcity', { ok: false, why: 'notoken', link: 'https://tc/profile.html?item=accessTokens' })
  const { poller, log } = make([run()], [bad.a])
  await poller.cycle()
  expect(log).toContainEqual(['link', 'https://github.com/o/r/pull/1', 'teamcity', 'https://tc/profile.html?item=accessTokens'])
})

test('a failed read stores why, with no facet, and a read that throws is unknown', async () => {
  const bad = adapter('github', { ok: false, why: 'unauthorised' })
  const { poller, log } = make([run()], [bad.a])
  await poller.cycle()
  expect(log).toContainEqual(['put', 'https://github.com/o/r/pull/1', 'github', null, 'unauthorised'])
  const throws: Adapter = { id: 'teamcity', applies: () => true, next: () => 0, read: async () => { throw new Error('boom') } }
  const second = make([run()], [throws])
  await second.poller.cycle()
  expect(second.log).toContainEqual(['put', 'https://github.com/o/r/pull/1', 'teamcity', null, 'unknown'])
})

test('a PR carries its run key and the repo its lane names', async () => {
  const { a, seen } = adapter('github', { ok: true, facet: {} })
  await make([run()], [a]).poller.cycle()
  expect(seen[0]).toMatchObject({ url: 'https://github.com/o/r/pull/1', run: 'PROJ-1', repo: '/w/r' })
})

test('events are told once, in plain words, then marked seen', async () => {
  const told: [string, string][] = []
  const { a } = adapter('github', { ok: true, facet: {} })
  const { poller, log } = make([run()], [a], { events: [{ id: 4, run: 'PROJ-1', kind: 'deploy', text: 'Add the queue is live in production.' }] }, (track, key) => told.push([track, key]))
  await poller.cycle()
  expect(told).toEqual([['Add the queue is live in production.', 'PROJ-1']])
  expect(log).toContainEqual(['seen', [4]])
})

test('refresh asks the store for each run, then reads everything now', async () => {
  const url = 'https://github.com/o/r/pull/1'
  const { a, seen } = adapter('github', { ok: true, facet: {} }, () => Infinity)
  const { poller, log } = make([run({ facts: { [url]: { github: fact(5) } } })], [a])
  await poller.refresh()
  expect(log).toContainEqual(['refresh', 'PROJ-1'])
  expect(seen).toHaveLength(1)
})
