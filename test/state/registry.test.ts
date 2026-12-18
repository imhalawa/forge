import { expect, test } from 'claude-code/testing'

import type { Registries, Registry } from '../../types'
import { REGISTRY } from '../views/fixtures'
import { githubRepo, prUrl, ticketUrl } from '../../src/views/links'
import {
  keysIn, laneAt, namedRun,
  current, type Io, isActive, NO_REGISTRIES, nameOf, parseRegistry, relevant, scan, scanStore, transitions,
} from '../../src/state/registry'

const registriesItem = (registry: Registry, mtimeMs = 1): Registries =>
  ({ dirs: ['/r/.git/forge'], place: '/r', files: { 'PROJ-1': { path: '/r/.git/forge/PROJ-1.json', mtimeMs, registry } } })

const withLane = (registry: Registry, id: string, state: string): Registry =>
  ({ ...registry, lanes: registry.lanes.map(lane => (lane.id === id ? { ...lane, state } : lane)) })

test('a registry parses its lanes and plan', () => {
  const report = parseRegistry(JSON.stringify(REGISTRY))
  expect(report?.lanes).toHaveLength(2)
  expect(report?.plan?.prs).toHaveLength(3)
})

test('bad JSON, or no lanes, is not a registry', () => {
  expect(parseRegistry('{')).toBeUndefined()
  expect(parseRegistry('{"plan": {}}')).toBeUndefined()
})

test('a lane missing its fields is left out', () =>
  expect(parseRegistry('{"lanes": [{"id": "wt-1"}]}')?.lanes).toEqual([]))

test('a lane moving to review alerts once', () => {
  const before = registriesItem(REGISTRY)
  const after = registriesItem(withLane(REGISTRY, 'wt-2', 'review'), 2)
  expect(transitions(before, after)).toEqual([{ key: 'PROJ-1', text: 'Wt 2 is ready for your review.' }])
  expect(transitions(after, after)).toEqual([])
})

test('a stop and a merge alert too; building does not', () => {
  expect(transitions(registriesItem(REGISTRY), registriesItem(withLane(REGISTRY, 'wt-2', 'stopped'))))
    .toEqual([{ key: 'PROJ-1', text: 'Wt 2 stopped: forge needs your answer.' }])
  expect(transitions(registriesItem(withLane(REGISTRY, 'wt-2', 'review')), registriesItem(REGISTRY))).toEqual([])
})

test('a registry read for the first time alerts nothing', () =>
  expect(transitions(NO_REGISTRIES, registriesItem(withLane(REGISTRY, 'wt-2', 'review')))).toEqual([]))

test('a run with an unstarted PR is active; all merged is not', () => {
  expect(isActive(REGISTRY)).toBe(true)
  const done = { ...REGISTRY, plan: { prs: REGISTRY.plan!.prs.slice(0, 1) }, lanes: REGISTRY.lanes.slice(0, 1) }
  expect(isActive(done)).toBe(false)
})

test('current is the ticket on view, or the run whose branch the session is on, never another stored run', () => {
  expect(current(registriesItem(REGISTRY), 'PROJ-1')?.key).toBe('PROJ-1')
  expect(current(registriesItem(REGISTRY))).toBeUndefined()
  expect(current(registriesItem(REGISTRY), 'PROJ-9')).toBeUndefined()
  expect(current(NO_REGISTRIES)).toBeUndefined()
})

const fakeIo = (files: Record<string, { mtimeMs: number; text: string }>, reads: string[]): Io => ({
  home: async () => undefined,
  cwd: async () => '/r',
  process: { run: async () => ({ exitCode: 1, stdout: '' }) },
  fs: {
    list: async () => Object.keys(files).map(name => ({ name, kind: 'file' })),
    stat: async path => ({ mtimeMs: files[path.split('/').at(-1)!]!.mtimeMs }),
    read: async path => {
      reads.push(path)
      return files[path.split('/').at(-1)!]!.text
    },
  },
  session: { repo: async () => null },
})

test('scan reads a registry only when its file changed', async () => {
  const reads: string[] = []
  const files = { 'PROJ-1.json': { mtimeMs: 1, text: JSON.stringify(REGISTRY) }, 'PROJ-1.json.lock': { mtimeMs: 1, text: '' } }
  const first = await scan(fakeIo(files, reads), { dirs: ['/r/.git/forge'], files: {} })
  expect(Object.keys(first.files)).toEqual(['PROJ-1'])
  await scan(fakeIo(files, reads), first)
  expect(reads).toEqual(['/r/.git/forge/PROJ-1.json'])
  files['PROJ-1.json'] = { mtimeMs: 2, text: JSON.stringify(withLane(REGISTRY, 'wt-2', 'review')) }
  const third = await scan(fakeIo(files, reads), first)
  expect(reads).toHaveLength(2)
  expect(third.files['PROJ-1']?.registry.lanes[1]?.state).toBe('review')
})

test('a registry caught mid-write keeps its last good copy', async () => {
  const files = { 'PROJ-1.json': { mtimeMs: 1, text: JSON.stringify(REGISTRY) } }
  const first = await scan(fakeIo(files, []), { dirs: ['/r/.git/forge'], files: {} })
  files['PROJ-1.json'] = { mtimeMs: 2, text: '{"lanes": [' }
  const second = await scan(fakeIo(files, []), first)
  expect(second.files['PROJ-1']?.registry.lanes).toHaveLength(2)
})

test('no folder, no scan', async () =>
  expect(await scan(fakeIo({}, []), NO_REGISTRIES)).toEqual(NO_REGISTRIES))

const HOME_PATH = '/home/me/.forge/PROJ-1.json'
const homeRegs = (place: string): Registries => ({
  dirs: ['/home/me/.forge'],
  place,
  files: { 'PROJ-1': { path: HOME_PATH, mtimeMs: 1, registry: {
    ...REGISTRY, lanes: REGISTRY.lanes.map(lane => ({ ...lane, repo: '/w/shared/aws', worktree: `/w/shared/aws/.worktrees/${lane.branch}` })),
  } } },
})

test('a run in the home folder shows in the repo its lanes change', () =>
  expect(relevant(homeRegs('/w/shared/aws')).map(([key]) => key)).toEqual(['PROJ-1']))

test('a run shows in the folder that holds its clones, and in a lane worktree', () => {
  expect(relevant(homeRegs('/w')).map(([key]) => key)).toEqual(['PROJ-1'])
  expect(relevant(homeRegs('/w/shared/aws/.worktrees/PROJ-1-wt-2')).map(([key]) => key)).toEqual(['PROJ-1'])
})

test('a run is not shown in an unrelated repo', () => {
  expect(relevant(homeRegs('/w/payments-backend/api'))).toEqual([])
  expect(current(homeRegs('/w/payments-backend/api'))).toBeUndefined()
  expect(transitions(homeRegs('/elsewhere'), homeRegs('/elsewhere'))).toEqual([])
})

test('the home registry wins over an older copy in the repo', async () => {
  const io: Io = { ...fakeIo({ 'PROJ-1.json': { mtimeMs: 1, text: JSON.stringify(REGISTRY) } }, []) }
  const registries = await scan(io, { dirs: ['/home/me/.forge', '/r/.git/forge'], files: {} })
  expect(registries.files['PROJ-1']?.path).toBe('/home/me/.forge/PROJ-1.json')
})

test('a PR is named by the plan, else by its branch in words', () => {
  expect(nameOf(REGISTRY, 'PROJ-1', REGISTRY.lanes[0]!)).toBe('Remove the config')
  expect(nameOf(REGISTRY, 'PROJ-1', REGISTRY.lanes[1]!)).toBe('Wt 2')
})

test('GitHub remotes give the repo, SSH and HTTPS alike', () => {
  expect(githubRepo('git@github.com:acme/payments.git')).toBe('acme/payments')
  expect(githubRepo('https://github.com/acme/payments')).toBe('acme/payments')
  expect(githubRepo('https://token@github.com/acme/payments.git/')).toBe('acme/payments')
  expect(githubRepo('ssh://git@github.com/acme/payments.git')).toBe('acme/payments')
})

test('any other host gives no link', () => {
  expect(githubRepo('git@gitlab.com:a/b.git')).toBeNull()
  expect(prUrl(null, 4)).toBeNull()
})

test('a PR link and a ticket link', () => {
  expect(prUrl('git@github.com:o/r.git', 4242)).toBe('https://github.com/o/r/pull/4242')
  expect(ticketUrl('https://example.atlassian.net/', 'PROJ-2')).toBe('https://example.atlassian.net/browse/PROJ-2')
  expect(ticketUrl(undefined, 'PROJ-2')).toBeNull()
  expect(ticketUrl('javascript:alert(1)', 'PROJ-2')).toBeNull()
})

const two = (branch?: string): Registries => ({
  dirs: ['/home/me/.forge'], place: '/w', branch,
  files: {
    'PROJ-1': { path: '/home/me/.forge/PROJ-1.json', mtimeMs: 1, registry: REGISTRY },
    'PROJ-2': { path: '/home/me/.forge/PROJ-2.json', mtimeMs: 2, registry: REGISTRY },
  },
})

test('the pane follows the branch\'s ticket before the run written last', () => {
  expect(current(two('PROJ-1-retry-refund'))?.key).toBe('PROJ-1')
  expect(current(two('main'))?.key).not.toBe('PROJ-1')
  expect(current(two('PROJ-1-retry-refund'), 'PROJ-2')?.key).toBe('PROJ-2')
})

test('a text names a run only when exactly one key in it has a state file', () => {
  expect(keysIn('/forge PROJ-1 and PROJ-1 again, PROJ-22')).toEqual(['PROJ-1', 'PROJ-22'])
  expect(namedRun(two(), '/forge PROJ-1')).toBe('PROJ-1')
  expect(namedRun(two(), 'compare PROJ-1 with PROJ-2')).toBeUndefined()
  expect(namedRun(two(), 'PROJ-9 is new')).toBeUndefined()
})

test('ticketUrl accepts a base that already ends in /browse/', () => {
  expect(ticketUrl('https://x.atlassian.net/browse/', 'PROJ-1')).toBe('https://x.atlassian.net/browse/PROJ-1')
})

test('ticketUrl accepts a bare base', () => {
  expect(ticketUrl('https://x.atlassian.net', 'PROJ-1')).toBe('https://x.atlassian.net/browse/PROJ-1')
})

test('ticketUrl rejects a non-https base', () => {
  expect(ticketUrl('http://x.atlassian.net', 'PROJ-1')).toBeNull()
})

test('a store that fails is remembered in the registries so the pane can say why, and clears when it answers', async () => {
  const bad = { runs: async () => { throw new Error('no server answered forge') } }
  const previous = { files: {} } as never
  await expect(scanStore(bad as never, previous)).rejects.toThrow('no server answered forge')
  const ok = await scanStore({ runs: async () => [] } as never, { files: {}, storeError: 'old' } as never)
  expect(ok.storeError).toBeUndefined()
})

test('a folder inside a lane in work names its run and plan row; any other folder, or a finished lane, names none', () => {
  const registry = { ...REGISTRY, lanes: REGISTRY.lanes.map(lane => ({ ...lane, worktree: `/r/.worktrees/PROJ-1-${lane.id}` })) }
  const at = (folder: string, lanes = registry.lanes) => laneAt(registriesItem({ ...registry, lanes } as Registry), folder)
  const first = registry.lanes.find(lane => lane.state === 'building')!
  expect(at(`/r/.worktrees/PROJ-1-${first.id}/src/Api`)).toEqual({ key: 'PROJ-1', pr: first.pr })
  expect(at(`/r/.worktrees/PROJ-1-${first.id}`)).toEqual({ key: 'PROJ-1', pr: first.pr })
  expect(at(`/r/.worktrees/PROJ-1-${first.id}-old`)).toBeUndefined()
  expect(at('/r')).toBeUndefined()
  expect(at(`/r/.worktrees/PROJ-1-${first.id}`, registry.lanes.map(lane => ({ ...lane, state: 'merged' })))).toBeUndefined()
})
