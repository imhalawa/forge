import { expect, test } from 'claude-code/testing'

import type { Ctx, Fact, Host, PrRef } from '../../../src/adapters/adapter'
import { github } from '../../../src/adapters/github/github'
import { read } from '../../fixtures/states'

const URL = 'https://github.com/o/r/pull/7'
const pullRequest: PrRef = { url: URL, run: 'PROJ-1', facts: {} }
const host = (run: Host['run']): Ctx => ({ host: { run, fetch: async () => ({ status: 200, ok: true, text: '' }), token: async () => undefined }, now: 0, pipelines: {}, read, fetched: new Set(), cache: new Map() })
const next = (fill?: Fact) => github.next(fill, pullRequest, 0)
const fact = (facet: unknown): Fact => ({ facet, readAt: 0, ok: true, why: null })

test('it reads a PR with gh and answers the signal with its merge commit', async () => {
  const seen: string[][] = []
  const out = JSON.stringify({ mergeCommit: { oid: 'abc123' }, mergedAt: '2026-12-01T10:00:00Z', statusCheckRollup: [], latestReviews: [], reviewRequests: [] })
  const result = await github.read(pullRequest, host(async argv => { seen.push([...argv]); return { exitCode: 0, stdout: out } }))
  expect(seen[0]!.slice(0, 4)).toEqual(['gh', 'pr', 'view', URL])
  expect(seen[0]).toContain('--json')
  expect(result).toMatchObject({ ok: true, facet: { state: 'merged', mergeCommit: 'abc123', mergedAt: '2026-12-01T10:00:00Z' } })
})

test('a gh that fails is unreachable, and output that is not a PR is unknown', async () => {
  expect(await github.read(pullRequest, host(async () => ({ exitCode: 1, stdout: '' })))).toMatchObject({ ok: false, why: 'unreachable' })
  expect(await github.read(pullRequest, host(async () => ({ exitCode: 0, stdout: 'nope' })))).toMatchObject({ ok: false, why: 'unknown' })
})

test('gh runs with the tool folders on its PATH, which the engine lacks on a Mac', async () => {
  let env: Record<string, string> | undefined
  await github.read(pullRequest, { ...host(async () => ({ exitCode: 1, stdout: '' })), host: { ...host(async () => ({ exitCode: 1, stdout: '' })).host, run: async (_a, options) => { env = options?.env; return { exitCode: 1, stdout: '' } } } })
  expect(env?.PATH).toContain('/opt/homebrew/bin')
})

test('every PR is read, even a merged one, for its merge commit', () => {
  expect(github.applies(pullRequest)).toBe(true)
})

test('an open PR is read again in a minute; a merged one once it has its commit; a closed one never', () => {
  expect(next(undefined)).toBe(0)
  expect(next(fact({ state: 'open' }))).toBe(60_000)
  expect(next(fact({ state: 'merged', mergeCommit: 'abc' }))).toBe(Infinity)
  expect(next(fact({ state: 'merged', mergeCommit: null }))).toBe(60_000)
  expect(next(fact({ state: 'closed' }))).toBe(Infinity)
})
