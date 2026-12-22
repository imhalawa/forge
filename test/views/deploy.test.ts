import { expect, test } from 'claude-code/testing'

import type { Fact } from '../../src/adapters/adapter'
import { deployOf } from '../../src/views/deploy'

const fact = (facet: unknown, over: Partial<Fact> = {}): Fact => ({ facet, readAt: 1, ok: true, why: null, ...over })
const track = (env: Record<string, { state: string; build?: { number: string; url?: string; at?: number } }>, name?: string) => ({ ...(name ? { name } : {}), env })

test('no fact draws nothing', () => expect(deployOf(undefined)).toEqual({ chips: [] }))

test('one track: each environment in its order, with its state and build link', () => {
  const factItem = fact({ tracks: [track({ testing: { state: 'done', build: { number: '7', url: 'https://tc/7' } }, acceptance: { state: 'running' }, production: { state: 'pending' } })] })
  expect(deployOf(factItem)).toEqual({ chips: [
    { env: 'testing', label: 'Test', state: 'done', url: 'https://tc/7', number: '7' },
    { env: 'acceptance', label: 'Acceptance', state: 'running' },
    { env: 'production', label: 'Production', state: 'pending' },
  ] })
})

test("the plan's own environment names read as written, capitalised", () => {
  const factItem = fact({ tracks: [track({ staging: { state: 'done' }, production: { state: 'done' } })] })
  expect(deployOf(factItem).chips.map(chip => chip.label)).toEqual(['Staging', 'Production'])
})

test('several tracks: an environment is done only when every track is, a failure wins, and a run beats a wait', () => {
  const two = (first: string, second: string) => deployOf(fact({ tracks: [track({ testing: { state: first } }, 'api'), track({ testing: { state: second } }, 'lambda')] })).chips[0]!.state
  expect(two('done', 'done')).toBe('done')
  expect(two('done', 'failed')).toBe('failed')
  expect(two('done', 'queued')).toBe('queued')
  expect(two('done', 'waiting')).toBe('waiting')
  expect(two('done', 'pending')).toBe('pending')
})

test('a read that failed says why in plain words, and shows no stale chips', () => {
  const factItem = fact({ tracks: [track({ testing: { state: 'done' } })] }, { ok: false, why: 'unauthorised' })
  const out = deployOf(factItem)
  expect(out.chips).toHaveLength(0)
  expect(out.note).toBe('TeamCity refused the token: replace it with a valid read-only one')
  expect(deployOf(fact(null, { ok: false, why: 'notoken' }))).toMatchObject({ note: 'Claude has no TeamCity token', help: 'Name its token variable under teamcityTokens in ~/.forge/config/settings.json, and set it under env in ~/.claude/settings.json' })
  expect(deployOf(fact(null, { ok: false, why: 'unmapped' }))).toEqual({ chips: [], note: 'No pipeline is mapped for this repo: add it to pipelines.json', failed: true, isUnmapped: true })
  expect(deployOf(fact(null, { ok: false, why: 'unreachable' })).note).toBe('TeamCity did not answer')
  expect(deployOf(fact(null, { ok: false, why: 'unknown' })).note).toBe('TeamCity answered something forge could not read')
})

test('a token problem carries the link that makes a new token, and nothing else does', () => {
  const link = 'https://tc/profile.html?item=accessTokens'
  expect(deployOf(fact(null, { ok: false, why: 'notoken', link })).action).toEqual({ label: 'Create a token', url: link })
  expect(deployOf(fact(null, { ok: false, why: 'unauthorised', link })).action).toEqual({ label: 'Create a token', url: link })
  expect(deployOf(fact(null, { ok: false, why: 'unreachable', link })).action).toBeUndefined()
  expect(deployOf(fact(null, { ok: false, why: 'notoken' })).action).toBeUndefined()
})

test('a deploy nobody started is said, in the environment it waits for', () => {
  const factItem = fact({ tracks: [track({ testing: { state: 'waiting' }, production: { state: 'pending' } })] })
  expect(deployOf(factItem).note).toBe('No deploy has started in Test: start it in TeamCity')
})

test('a repo with no pipeline says so, with no chips and no token link', () => {
  const deployItem = deployOf({ facet: { tracks: [], none: true }, readAt: 1, ok: true, why: null } as never)
  expect(deployItem).toEqual({ chips: [], note: 'No pipeline: forge has no deploy to follow for this repo' })
})

test('a chip carries its build number and the newest build time across its tracks', () => {
  const out = deployOf(fact({ tracks: [track({ testing: { state: 'done', build: { number: '7', url: 'https://tc/7', at: 1000 } } }), track({ testing: { state: 'done', build: { number: '8', at: 2000 } } })] }))
  expect(out.chips[0]).toMatchObject({ number: '7', url: 'https://tc/7', at: 2000 })
})
