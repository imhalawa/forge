import { expect, test } from 'claude-code/testing'

import type { Ctx, Fact, Host, Pipelines, PrRef } from '../../../src/adapters/adapter'
import { stepKinds, stepsOf, teamcity } from '../../../src/adapters/teamcity/teamcity'
import { read } from '../../fixtures/states'

const SERVER = 'teamcity.tooling.aws.cool.blue'
const MERGED_AT = '2026-12-01T10:00:00Z'
const merged = (sha = 'm1'): Fact => ({ facet: { state: 'merged', mergeCommit: sha, mergedAt: MERGED_AT }, readAt: 0, ok: true, why: null })
const pullRequest = (over: Partial<PrRef> = {}): PrRef => ({ url: 'https://github.com/o/r/pull/1', run: 'PROJ-1', repo: '/w/payments-api', facts: { github: merged() }, ...over })

const IDS = { testing: 'Pay_DeployTesting', acceptance: 'Pay_DeployAcceptance', production: 'Pay_DeployProduction' }
const PIPES: Pipelines = { 'payments-api': [{ server: SERVER, project: 'Pay', environments: IDS }] }

type Route = (url: string) => { status?: number; body?: unknown } | undefined
const builds = (...second: unknown[]) => ({ build: second })
const done = (number: string, version: string) => ({ id: number, number, state: 'finished', status: 'SUCCESS', webUrl: `https://tc/${number}`, revisions: { revision: [{ version }] } })

const setup = (route: Route, options: { token?: string | undefined; git?: (argv: readonly string[]) => number } = {}) => {
  const urls: string[] = []
  const git: string[][] = []
  const host: Host = {
    run: async argv => { git.push([...argv]); return { exitCode: options.git?.(argv) ?? 0, stdout: '' } },
    fetch: async url => {
      urls.push(url)
      const report = route(url) ?? { status: 404 }
      const status = report.status ?? 200
      return { status, ok: status < 400, text: JSON.stringify(report.body ?? {}) }
    },
    token: async server => (server === SERVER ? ('token' in options ? options.token : 'tok') : undefined),
  }
  const context = (pipelines: Pipelines = PIPES): Ctx => ({ host, now: Date.parse(MERGED_AT) + 5 * 60_000, pipelines, read, fetched: new Set(), cache: new Map() })
  return { ctx: context, urls, git }
}

const happy: Route = url => {
  if (url.includes('buildQueue')) return { body: builds() }
  if (url.includes('Pay_DeployTesting')) return { body: builds(done('7', 'm1')) }
  return { body: builds() }
}

test('it has something to say only about a merged PR whose merge commit is known', () => {
  expect(teamcity.applies(pullRequest())).toBe(true)
  expect(teamcity.applies(pullRequest({ facts: {} }))).toBe(false)
  expect(teamcity.applies(pullRequest({ facts: { github: { ...merged(), facet: { state: 'open' } } } }))).toBe(false)
  expect(teamcity.applies(pullRequest({ facts: { github: { ...merged(), facet: { state: 'merged', mergeCommit: null } } } }))).toBe(false)
})

test('a repo with no pipeline in the map is unmapped, and the answer names the repo', async () => {
  const { ctx } = setup(happy)
  expect(await teamcity.read(pullRequest(), ctx({}))).toMatchObject({ ok: false, why: 'unmapped', detail: expect.stringContaining('payments-api') })
})

test('a repo marked as having no pipeline answers none, with no token and no TeamCity call', async () => {
  const { ctx, urls } = setup(happy)
  const result = await teamcity.read(pullRequest(), ctx({ 'payments-api': { none: true } } as Pipelines))
  expect(result).toEqual({ ok: true, facet: { tracks: [], none: true } })
  expect(urls).toEqual([])
  expect(teamcity.next(result as never, pullRequest(), Date.now())).toBe(Infinity)
})

test('it reads each environment\'s builds and answers where the PR is', async () => {
  const { ctx, urls } = setup(happy)
  const result = await teamcity.read(pullRequest(), ctx())
  expect(result).toEqual({ ok: true, facet: { tracks: [{ env: {
    testing: { state: 'done', build: { number: '7', url: 'https://tc/7' } }, acceptance: { state: 'pending' }, production: { state: 'pending' } } }] } })
  expect(urls.every(unit => unit.startsWith(`https://${SERVER}/app/rest/`))).toBe(true)
  expect(urls.some(unit => unit.includes('buildQueue') && unit.includes('Pay_DeployAcceptance'))).toBe(true)
})

test('the token is the read-only one for that server, sent as a bearer', async () => {
  const seen: (Record<string, string> | undefined)[] = []
  const state = setup(happy)
  const context = state.ctx()
  const fetch = context.host.fetch
  context.host.fetch = async (unit, init) => { seen.push(init?.headers); return fetch(unit, init) }
  await teamcity.read(pullRequest(), context)
  expect(seen[0]).toMatchObject({ Authorization: 'Bearer tok', Accept: 'application/json' })
})

test('no token is notoken and names the variable; a refused one is unauthorised', async () => {
  expect(await teamcity.read(pullRequest(), setup(happy, { token: undefined }).ctx())).toMatchObject({ ok: false, why: 'notoken', detail: expect.stringContaining('TEAMCITY_TOKEN_WORKLOADS'), link: `https://${SERVER}/profile.html?item=accessTokens` })
  expect(await teamcity.read(pullRequest(), setup(() => ({ status: 401 })).ctx())).toMatchObject({ ok: false, why: 'unauthorised', link: `https://${SERVER}/profile.html?item=accessTokens` })
})

test('a server forge has no token variable for is unauthorised', async () => {
  const pipes: Pipelines = { 'payments-api': [{ server: 'tc.example.org', project: 'Pay', environments: IDS }] }
  expect(await teamcity.read(pullRequest(), setup(happy).ctx(pipes))).toMatchObject({ ok: false, why: 'notoken', detail: expect.stringContaining('tc.example.org') })
})

test('a server that fails or does not answer is unreachable', async () => {
  expect(await teamcity.read(pullRequest(), setup(() => ({ status: 500 })).ctx())).toMatchObject({ ok: false, why: 'unreachable' })
  const state = setup(happy)
  const context = state.ctx()
  context.host.fetch = async () => { throw new Error('offline') }
  expect(await teamcity.read(pullRequest(), context)).toMatchObject({ ok: false, why: 'unreachable' })
})

test('a build at a later commit counts when git says it descends from the merge commit', async () => {
  const route: Route = url => (url.includes('Pay_DeployTesting') && !url.includes('buildQueue') ? { body: builds(done('8', 'm2')) } : { body: builds() })
  const yes = setup(route, { git: argv => (argv.includes('--is-ancestor') ? 0 : 0) })
  expect(((await teamcity.read(pullRequest(), yes.ctx())) as { facet: { tracks: { env: { testing: { state: string } } }[] } }).facet.tracks[0]!.env.testing.state).toBe('done')
  expect(yes.git).toContainEqual(['git', '-C', '/w/payments-api', 'merge-base', '--is-ancestor', 'm1', 'm2'])
  const no = setup(route, { git: argv => (argv.includes('--is-ancestor') ? 1 : 0) })
  expect(((await teamcity.read(pullRequest(), no.ctx())) as { facet: { tracks: { env: { testing: { state: string } } }[] } }).facet.tracks[0]!.env.testing.state).toBe('pending')
})

test('a repo is fetched once for all its PRs in a cycle, and a URL is read once', async () => {
  const state = setup(happy)
  const context = state.ctx()
  await teamcity.read(pullRequest(), context)
  await teamcity.read(pullRequest({ url: 'https://github.com/o/r/pull/2', facts: { github: merged('m2') } }), context)
  expect(state.git.filter(first => first.includes('fetch'))).toHaveLength(1)
  expect(state.urls.filter(unit => unit.includes('Pay_DeployTesting') && !unit.includes('buildQueue'))).toHaveLength(1)
})

const needs = (...ids: string[]) => ({ 'snapshot-dependencies': { 'snapshot-dependency': ids.map(id => ({ 'source-buildType': { id } })) } })
const CHAIN = { buildType: [
  { id: 'A_PullRequest', name: 'Pull Request', ...needs() },
  { id: 'A_Build', name: 'Build', ...needs() },
  { id: 'A_Publish', name: 'Publish', ...needs('A_Build') },
  { id: 'A_Acc', name: 'Deploy to Acceptance', ...needs('A_Test') },
  { id: 'A_Test', name: 'Deploy to Testing', ...needs('A_Publish') },
  { id: 'A_Smoke', name: 'Run Smoke Tests (Manual Trigger Only)', ...needs() },
] }

test('the steps are the project\'s build configurations in TeamCity\'s dependency order, leaving out the ones outside the chain', () =>
  expect(Object.keys(stepsOf(CHAIN.buildType))).toEqual(['Build', 'Publish', 'Deploy to Testing', 'Deploy to Acceptance']))

test('a project whose configurations have no dependencies keeps them all, in TeamCity\'s order', () =>
  expect(Object.keys(stepsOf([{ id: 'T', name: 'Deploy to testing' }, { id: 'P', name: 'Deploy to production' }]))).toEqual(['Deploy to testing', 'Deploy to production']))

test('the TeamCity steps win over the map\'s environments, and are read once until they go stale', async () => {
  const route: Route = url => {
    if (url.includes('/projects/')) return { body: CHAIN }
    return url.includes('A_Acc') && !url.includes('buildQueue') ? { body: builds(done('3', 'm1')) } : { body: builds() }
  }
  const { ctx, urls } = setup(route)
  const lasting = new Map()
  const result = await teamcity.read(pullRequest(), { ...ctx(), lasting })
  const env = (result as { facet: { tracks: { env: Record<string, { state: string }> }[] } }).facet.tracks[0]!.env
  expect(Object.keys(env)).toEqual(['Build', 'Publish', 'Deploy to Testing', 'Deploy to Acceptance'])
  expect(env['Deploy to Acceptance']!.state).toBe('done')
  expect(urls.some(unit => unit.includes('A_PullRequest') || unit.includes('Pay_DeployTesting'))).toBe(false)
  await teamcity.read(pullRequest(), { ...ctx(), lasting })
  expect(urls.filter(unit => unit.includes('/projects/'))).toHaveLength(1)
})

test('a project TeamCity lists empty, with no environments in the map, is unmapped', async () => {
  const result = await teamcity.read(pullRequest(), setup(() => ({ body: { buildType: [] } })).ctx({ 'payments-api': [{ server: SERVER, project: 'Pay' }] }))
  expect(result).toMatchObject({ ok: false, why: 'unmapped', detail: expect.stringContaining('Pay') })
})

test('a repo with several tracks answers one track each, named', async () => {
  const pipes: Pipelines = { 'payments-api': [
    { server: SERVER, project: 'Pay', track: 'api', environments: IDS },
    { server: SERVER, project: 'Pay', track: 'lambda', environments: { testing: 'L_Test' } }] }
  const route: Route = url => (url.includes('buildQueue') ? { body: builds() } : url.includes('L_Test') ? { body: builds() } : { body: builds(done('7', 'm1')) })
  const report = await teamcity.read(pullRequest(), setup(route).ctx(pipes)) as { facet: { tracks: { name: string }[] } }
  expect(report.facet.tracks.map(track => track.name)).toEqual(['api', 'lambda'])
})

test('it reads again in half a minute while a build runs, every three minutes while waiting, and never once live', () => {
  const now = Date.parse(MERGED_AT) + 3_600_000
  const at = (facet: unknown): Fact => ({ facet, readAt: 0, ok: true, why: null })
  const env = (testing: string, production = 'pending') => ({ tracks: [{ env: { testing: { state: testing }, production: { state: production } } }] })
  expect(teamcity.next(undefined, pullRequest(), now)).toBe(0)
  expect(teamcity.next(at(env('running')), pullRequest(), now)).toBe(30_000)
  expect(teamcity.next(at(env('queued')), pullRequest(), now)).toBe(30_000)
  expect(teamcity.next(at(env('done')), pullRequest(), now)).toBe(180_000)
  expect(teamcity.next(at(env('done', 'done')), pullRequest(), now)).toBe(Infinity)
})

test('a PR merged more than three days ago that is not live yet, or whose read failed, is still read, slowly', () => {
  const now = Date.parse(MERGED_AT) + 4 * 86_400_000
  expect(teamcity.next({ facet: { tracks: [{ env: { production: { state: 'pending' } } }] }, readAt: 0, ok: true, why: null }, pullRequest(), now)).toBe(3_600_000)
  expect(teamcity.next({ facet: null, readAt: 0, ok: false, why: 'unmapped' }, pullRequest(), now)).toBe(1_800_000)
})

test('a PR merged more than three days ago that is live is left alone', () => {
  const now = Date.parse(MERGED_AT) + 4 * 86_400_000
  expect(teamcity.next({ facet: { tracks: [{ env: { production: { state: 'done' } } }] }, readAt: 0, ok: true, why: null }, pullRequest(), now)).toBe(Infinity)
})

test('a finished build carries its finish time, asked for with the start and finish dates', async () => {
  const finished = { ...done('7', 'm1'), startDate: '20261201T100100+0000', finishDate: '20261201T100400+0000' }
  const { ctx, urls } = setup(url => (url.includes('Pay_DeployTesting') && !url.includes('buildQueue') ? { body: builds(finished) } : { body: builds() }))
  const result = await teamcity.read(pullRequest(), ctx())
  expect(result.ok && (result.facet as { tracks: { env: Record<string, { build?: { at?: number } }> }[] }).tracks[0]!.env.testing!.build!.at).toBe(Date.parse('2026-12-01T10:04:00Z'))
  expect(urls.some(unit => unit.includes('startDate,finishDate'))).toBe(true)
})

test('a step takes its kind from the type TeamCity gives it, through states.json, and a type with no meaning gives none', () =>
  expect(stepKinds([
    { id: 'B', name: 'Build', type: 'regular' },
    { id: 'D', name: 'Deploy to testing', type: 'deployment' },
    { id: 'C', name: 'Checks', type: 'composite' },
    { id: 'X', name: 'Untyped' },
  ], read)).toEqual({ Build: 'build', 'Deploy to testing': 'deploy', Checks: 'checks' }))
