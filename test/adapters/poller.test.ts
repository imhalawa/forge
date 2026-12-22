import { expect, test } from 'claude-code/testing'

import type { Adapter, Fact, PrRef, Result } from '../../src/adapters/adapter'
import { createPoller } from '../../src/adapters/poller'
import type { RunRow, Store, StoreEvent } from '../../src/adapters/store'

const NOW = 1_000_000
const lane = (id: string, prUrl: string | null, state = 'merged') => ({ id, pr: 'S1·1', subTask: 'PROJ-2', branch: 'b', base: 'main', state, prUrl, repo: '/w/r' })
const run = (over: Partial<RunRow> = {}, lanes = [lane('wt-1', 'https://github.com/o/r/pull/1')]): RunRow =>
  ({ key: 'PROJ-1', mtimeMs: 1, registry: { parent: 'PROJ-1', lanes } as never, facts: {}, live: [], refreshAt: null, ...over })
const fact = (age: number, facet: unknown = {}): Fact => ({ facet, readAt: NOW - age, ok: true, why: null })

const fake = (rows: RunRow[]) => {
  const log: unknown[][] = []
  const store: Pick<Store, 'runs' | 'factsPut'> = {
    runs: async () => rows,
    factsPut: async (url, adapter, facet, why, link) => { log.push(['put', url, adapter, facet, why]); if (link) log.push(['link', url, adapter, link]) },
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

const make = (rows: RunRow[], adapters: Adapter[]) => {
  const fill = fake(rows)
  const poller = createPoller({
    store: fill.store, adapters, now: () => NOW * 1000,
    host: { run: async () => ({ exitCode: 0, stdout: '' }), fetch: async () => ({ status: 200, ok: true, text: '' }), token: async () => undefined },
    pipelines: async () => ({}),
    states: async () => ({}),
  })
  return { ...fill, poller }
}

test('a store that is down is a cycle with nothing read, not a crash', async () => {
  const { a } = adapter('github', { ok: true, facet: {} })
  const down = { ...fake([run()]).store, runs: async () => { throw new Error('down') } }
  const poller = createPoller({ store: down, adapters: [a], now: () => NOW * 1000, host: {} as never, pipelines: async () => ({}), states: async () => ({}) })
  expect(await poller.cycle()).toEqual({ reads: 0 })
})

test('each PR of each run is read by each adapter that applies, and the fact is stored', async () => {
  const { a } = adapter('github', { ok: true, facet: { ci: 'passing' } })
  const { poller, log } = make([run()], [a])
  expect(await poller.cycle()).toEqual({ reads: 1 })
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

test('a cleaned-up run is read again only where a read of that pull request failed', async () => {
  const [failed, read] = ['https://github.com/o/r/pull/1', 'https://github.com/o/r/pull/2']
  const { a, seen } = adapter('github', { ok: true, facet: {} })
  const registry = { parent: 'PROJ-9', lanes: [lane('wt-1', failed), lane('wt-2', read)], cleanup: { pruned: true } }
  const facts = { [failed]: { github: { ...fact(99999), ok: false, why: 'unmapped' } }, [read]: { github: fact(99999) } }
  await make([run({ key: 'PROJ-9', registry, facts } as never)], [a]).poller.cycle()
  expect(seen).toHaveLength(1)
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

test('refresh reads everything now, even a fact an adapter calls final', async () => {
  const url = 'https://github.com/o/r/pull/1'
  const { a, seen } = adapter('github', { ok: true, facet: {} }, () => Infinity)
  const { poller } = make([run({ facts: { [url]: { github: fact(5) } } })], [a])
  expect(await poller.refresh()).toEqual({ reads: 1 })
  expect(seen).toHaveLength(1)
})

test('a cycle asked for while one runs waits for it, so two never read at once', async () => {
  let inFlight = 0
  let most = 0
  const settle = () => Promise.resolve().then(() => Promise.resolve())
  const slow: Adapter = { id: 'github', applies: () => true, next: () => 0, read: async () => { inFlight++; most = Math.max(most, inFlight); await settle(); inFlight--; return { ok: true, facet: {} } } }
  const { poller } = make([run()], [slow])
  await Promise.all([poller.cycle(), poller.cycle(true)])
  expect(most).toBe(1)
})
