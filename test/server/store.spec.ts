import { Database } from 'bun:sqlite'
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import type { JsonObject } from '../../src/scripts/json'
import {
  apply, connect, events, eventsSeen, fact, factsPut, lease, refresh, runStamps, runs, show, status, testsPut,
} from '../../src/server/store'
import { importJson } from '../../src/server/store-import'

const PLAN = {
  parent: { key: 'PROJ-1', title: 'T' },
  prs: [
    { pr: 'S1·1', subTask: 'PROJ-2', name: 'Add the queue', base: 'main' },
    { pr: 'S1·2', subTask: 'PROJ-3', name: 'Switch the stream', base: 'main' },
  ],
}
const FIRST_URL = 'https://github.com/o/r/pull/1'
const SECOND_URL = 'https://github.com/o/r/pull/2'

function lane(id: string, pullRequest: string, subTask: string, prUrl: string, state = 'merged'): JsonObject {
  return { id, pr: pullRequest, subTask, branch: `b${id}`, base: 'main', state, prUrl }
}

function facet(states: Record<string, string>): JsonObject {
  return {
    tracks: [{
      name: null,
      env: Object.fromEntries(Object.entries(states).map(([environment, state]) => [environment, { state, build: { number: '7', url: 'https://tc/7' } }])),
    }],
  }
}

let directory: string
let database: Database

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'forge-store-'))
  database = connect(directory)
})

afterEach(() => database.close())

function seed(): void {
  apply(database, 'PROJ-1', 'set-plan', null, PLAN)
  apply(database, 'PROJ-1', 'upsert', null, lane('wt-1', 'S1·1', 'PROJ-2', FIRST_URL))
  apply(database, 'PROJ-1', 'upsert', null, lane('wt-2', 'S1·2', 'PROJ-3', SECOND_URL))
}

describe('registry', () => {
  test('a new run starts empty', () => {
    expect(show(database, 'PROJ-9')).toEqual({ parent: null, maxLanes: 4, lanes: [] })
  })

  test('commands change the run and survive a reconnect', () => {
    seed()
    apply(database, 'PROJ-1', 'patch', 'wt-1', { state: 'ci' })
    const again = connect(directory)
    expect(show(again, 'PROJ-1').lanes.map((item) => item.state)).toEqual(['ci', 'merged'])
    again.close()
  })

  test('a refused command changes nothing', () => {
    seed()
    expect(() => apply(database, 'PROJ-1', 'patch', 'nope', { state: 'ci' })).toThrow()
    expect(show(database, 'PROJ-1').lanes).toHaveLength(2)
  })

  test('fill returns what it set', () => {
    seed()
    expect(apply(database, 'PROJ-1', 'fill', null, { trackerUrl: 'https://x.atlassian.net' })).toEqual(['trackerUrl'])
  })

  test('slots and restack read the run', () => {
    seed()
    expect(apply(database, 'PROJ-1', 'slots', null, null)).toBe(4)
    expect(apply(database, 'PROJ-1', 'restack', 'wt-1', null)).toEqual([])
  })

  test('an unknown command is refused', () => {
    expect(() => apply(database, 'PROJ-1', 'drop-table', null, {})).toThrow()
  })

  test('several connections all land their writes', () => {
    seed()
    const connections = [0, 1, 2].map(() => connect(directory))
    for (let round = 0; round < 10; round += 1) {
      connections.forEach((connection, index) => apply(connection, 'PROJ-1', 'merge', 'gaps', { [String(index * 100 + round)]: { gap: 'x', state: 'planning' } }))
    }
    connections.forEach((connection) => connection.close())
    expect(Object.keys(show(database, 'PROJ-1').gaps as JsonObject)).toHaveLength(30)
  })
})

describe('import', () => {
  function writeRun(key: string, registry: JsonObject): string {
    const path = join(directory, `${key}.json`)
    writeFileSync(path, JSON.stringify(registry))
    return path
  }

  test('a json registry is imported once and kept as imported', () => {
    const path = writeRun('PROJ-5', { parent: 'PROJ-5', maxLanes: 4, lanes: [lane('wt-1', 'S1·1', 'PROJ-6', FIRST_URL)] })
    expect(importJson(database, directory)).toEqual(['PROJ-5'])
    expect(show(database, 'PROJ-5').lanes[0]?.id).toBe('wt-1')
    expect(existsSync(`${path}.imported`)).toBe(true)
    expect(existsSync(path)).toBe(false)
    expect(importJson(database, directory)).toEqual([])
  })

  test('a run already in the store is not overwritten by a late file', () => {
    apply(database, 'PROJ-5', 'upsert', null, lane('wt-1', 'S1·1', 'PROJ-6', FIRST_URL, 'review'))
    const path = writeRun('PROJ-5', { parent: 'PROJ-5', maxLanes: 4, lanes: [lane('wt-1', 'S1·1', 'PROJ-6', FIRST_URL, 'building')] })
    expect(importJson(database, directory)).toEqual([])
    expect(show(database, 'PROJ-5').lanes[0]?.state).toBe('review')
    expect(existsSync(`${path}.imported`)).toBe(true)
  })

  test('a corrupt file is left alone', () => {
    const path = join(directory, 'PROJ-5.json')
    writeFileSync(path, '{')
    expect(importJson(database, directory)).toEqual([])
    expect(existsSync(path)).toBe(true)
  })
})

describe('facts', () => {
  test('a deploy fact rolls up to its sub-task', () => {
    seed()
    factsPut(database, FIRST_URL, 'teamcity', facet({ testing: 'done', acceptance: 'running', production: 'pending' }))
    expect((show(database, 'PROJ-1').deploy as JsonObject)['PROJ-2']).toEqual({ testing: 'done', acceptance: 'running', production: 'pending' })
  })

  test('a sub-task is in an environment only when every pr is', () => {
    seed()
    apply(database, 'PROJ-1', 'upsert', null, lane('wt-3', 'S1·3', 'PROJ-2', 'https://github.com/o/r/pull/3'))
    factsPut(database, FIRST_URL, 'teamcity', facet({ testing: 'done' }))
    factsPut(database, 'https://github.com/o/r/pull/3', 'teamcity', facet({ testing: 'queued' }))
    const deploy = show(database, 'PROJ-1').deploy as JsonObject
    expect((deploy['PROJ-2'] as JsonObject).testing).toBe('running')
  })

  test('every track must be done', () => {
    seed()
    const two = { tracks: [{ name: 'api', env: { testing: { state: 'done' } } }, { name: 'lambda', env: { testing: { state: 'failed' } } }] }
    factsPut(database, FIRST_URL, 'teamcity', two)
    expect(((show(database, 'PROJ-1').deploy as JsonObject)['PROJ-2'] as JsonObject).testing).toBe('failed')
  })

  test('status lists the sub-tasks live in the last environment', () => {
    seed()
    factsPut(database, FIRST_URL, 'teamcity', facet({ testing: 'done', acceptance: 'done', production: 'done' }))
    factsPut(database, SECOND_URL, 'teamcity', facet({ testing: 'done', acceptance: 'done', production: 'running' }))
    expect(status(database, 'PROJ-1').live).toEqual(['PROJ-2'])
  })

  test("the plan's own environment names decide what live is", () => {
    seed()
    apply(database, 'PROJ-1', 'set-plan', null, { ...PLAN, environments: ['staging', 'prod'] })
    factsPut(database, FIRST_URL, 'teamcity', facet({ staging: 'done', prod: 'done' }))
    expect(status(database, 'PROJ-1').live).toEqual(['PROJ-2'])
  })

  test('a fact is stored with its read time', () => {
    factsPut(database, FIRST_URL, 'github', { ci: 'passing' }, { now: 100 })
    expect(fact(database, FIRST_URL, 'github')).toEqual({ facet: { ci: 'passing' }, readAt: 100, ok: true, why: null, link: null })
  })

  test('a failed read keeps the last facet and says why', () => {
    factsPut(database, FIRST_URL, 'github', { ci: 'passing' }, { now: 100 })
    factsPut(database, FIRST_URL, 'github', null, { ok: false, why: 'unreachable', now: 200 })
    expect(fact(database, FIRST_URL, 'github')).toEqual({ facet: { ci: 'passing' }, readAt: 200, ok: false, why: 'unreachable', link: null })
  })

  test('a failed read can carry a link to fix it', () => {
    factsPut(database, FIRST_URL, 'teamcity', null, { ok: false, why: 'notoken', link: 'https://tc/profile.html?item=accessTokens', now: 100 })
    expect(fact(database, FIRST_URL, 'teamcity')?.link).toBe('https://tc/profile.html?item=accessTokens')
    factsPut(database, FIRST_URL, 'teamcity', { tracks: [] }, { now: 200 })
    expect(fact(database, FIRST_URL, 'teamcity')?.link).toBeNull()
  })

  test('a store made before links gets the column', () => {
    const folder = mkdtempSync(join(tmpdir(), 'forge-old-'))
    const old = new Database(join(folder, 'forge.db'))
    old.run('create table facts (pr_url text not null, adapter text not null, facet text, read_at real not null, ok integer not null, why text, primary key (pr_url, adapter))')
    old.run("insert into facts values ('u','github',null,1,0,'unknown')")
    old.close()
    const upgraded = connect(folder)
    expect(fact(upgraded, 'u', 'github')?.link).toBeNull()
    factsPut(upgraded, 'u', 'github', null, { ok: false, why: 'notoken', link: 'x', now: 2 })
    expect(fact(upgraded, 'u', 'github')?.link).toBe('x')
    upgraded.close()
  })
})

describe('events', () => {
  test('a new open review comment is told once, and the first read tells nothing', () => {
    apply(database, 'PROJ-1', 'upsert', null, lane('wt-1', 'S1·1', 'PROJ-2', FIRST_URL, 'open'))
    const thread = (number: number, status = 'open') => ({ status, author: 'sam', text: 'x', url: `${FIRST_URL}#r${number}`, ...(number === 3 ? { severity: 'high' } : {}) })
    factsPut(database, FIRST_URL, 'github', { threads: [thread(1)] })
    expect(events(database)).toEqual([])
    factsPut(database, FIRST_URL, 'github', { threads: [thread(1), thread(2), thread(3), thread(4, 'resolved')] })
    factsPut(database, FIRST_URL, 'github', { threads: [thread(1), thread(2), thread(3), thread(4, 'resolved')] })
    expect(events(database).map(event => event.text)).toEqual(['2 new review comments on S1·1, 1 high.'])
  })

  test('a first read raises nothing', () => {
    seed()
    factsPut(database, FIRST_URL, 'teamcity', facet({ testing: 'done', acceptance: 'done', production: 'done' }))
    expect(events(database)).toEqual([])
  })

  test('going live raises one event in plain words', () => {
    seed()
    factsPut(database, FIRST_URL, 'teamcity', facet({ production: 'running' }))
    factsPut(database, FIRST_URL, 'teamcity', facet({ production: 'done' }))
    factsPut(database, FIRST_URL, 'teamcity', facet({ production: 'done' }))
    const [event, ...rest] = events(database)
    expect(rest).toEqual([])
    expect([event?.run, event?.kind, event?.text]).toEqual(['PROJ-1', 'deploy', 'Add the queue is live in production.'])
  })

  test('a failure and a forgotten deploy are raised', () => {
    seed()
    factsPut(database, FIRST_URL, 'teamcity', facet({ acceptance: 'running' }))
    factsPut(database, FIRST_URL, 'teamcity', facet({ acceptance: 'failed' }))
    factsPut(database, SECOND_URL, 'teamcity', facet({ testing: 'pending' }))
    factsPut(database, SECOND_URL, 'teamcity', facet({ testing: 'waiting' }))
    expect(events(database).map((event) => event.text)).toEqual([
      'Add the queue failed in acceptance.',
      'Switch the stream is merged, but nobody started its deploy in testing.',
    ])
  })

  test('a seen event is not listed again', () => {
    seed()
    factsPut(database, FIRST_URL, 'teamcity', facet({ production: 'running' }))
    factsPut(database, FIRST_URL, 'teamcity', facet({ production: 'done' }))
    eventsSeen(database, events(database).map((event) => event.id))
    expect(events(database)).toEqual([])
  })
})

describe('lease, refresh and runs', () => {
  test('one owner holds a lease until it expires', () => {
    expect(lease(database, 'poll', 'a', 60, 0).held).toBe(true)
    expect(lease(database, 'poll', 'b', 60, 30).held).toBe(false)
    expect(lease(database, 'poll', 'a', 60, 40).held).toBe(true)
    expect(lease(database, 'poll', 'b', 60, 101).held).toBe(true)
  })

  test('a forge loaded later takes the lease from one loaded earlier, never the other way', () => {
    expect(lease(database, 'poll', '1000-old', 60, 0).held).toBe(true)
    expect(lease(database, 'poll', '2000-new', 60, 10).held).toBe(true)
    expect(lease(database, 'poll', '1000-old', 60, 20).held).toBe(false)
    expect(lease(database, 'poll', 'unstamped', 60, 30).held).toBe(false)
  })

  test('a forge loaded before owners were stamped gives the lease up to a stamped one', () => {
    expect(lease(database, 'poll', 'unstamped', 60, 0).held).toBe(true)
    expect(lease(database, 'poll', '1000-new', 60, 10).held).toBe(true)
  })

  test('take hands the lease to the asker at once, as a Refresh press does', () => {
    expect(lease(database, 'poll', '2000-new', 60, 0).held).toBe(true)
    expect(lease(database, 'poll', '1000-old', 60, 10, true).held).toBe(true)
    expect(lease(database, 'poll', '2000-new', 60, 20).held).toBe(true)
  })

  test('a refresh is visible in status', () => {
    seed()
    refresh(database, 'PROJ-1', 500)
    expect(status(database, 'PROJ-1').refreshAt).toBe(500)
  })

  test('runs lists each registry with a change stamp', () => {
    seed()
    const [run] = runs(database)
    expect(run?.key).toBe('PROJ-1')
    expect(run?.registry.lanes).toHaveLength(2)
    expect(typeof run?.mtimeMs).toBe('number')
  })

  test('runs carry the refresh request the poller answers', () => {
    seed()
    expect(runs(database)[0]?.refreshAt).toBeNull()
    refresh(database, 'PROJ-1', 500)
    expect(runs(database)[0]?.refreshAt).toBe(500)
  })

  test('a fact changes the stamp of its run', () => {
    seed()
    const before = runs(database)[0]?.mtimeMs ?? 0
    factsPut(database, FIRST_URL, 'teamcity', facet({ testing: 'done' }), { now: before / 1000 + 5 })
    expect(runs(database)[0]?.mtimeMs).toBeGreaterThan(before)
  })

  test('run stamps are small and follow the runs stamp', () => {
    seed()
    const [stamp] = runStamps(database)
    expect(Object.keys(stamp ?? {}).sort()).toEqual(['key', 'mtimeMs'])
    expect(stamp?.mtimeMs).toBe(runs(database)[0]?.mtimeMs)
  })
})

describe('tests', () => {
  test('a test run is kept per row, each test with its last outcome and who ran it', () => {
    seed()
    testsPut(database, 'PROJ-1', 'S1·1', [{ name: 'A.retries', outcome: 'passed' }, { name: 'A.gives_up', outcome: 'failed' }], 'agent-7', 100)
    testsPut(database, 'PROJ-1', 'S1·1', [{ name: 'A.gives_up', outcome: 'passed' }], null, 200)
    expect(status(database, 'PROJ-1').tests).toEqual({
      'S1·1': {
        'A.retries': { outcome: 'passed', at: 100, agent: 'agent-7' },
        'A.gives_up': { outcome: 'passed', at: 200, agent: null },
      },
    })
  })

  test('a test run moves the run stamp so the pane reads it', () => {
    seed()
    const before = runStamps(database)[0]!.mtimeMs
    testsPut(database, 'PROJ-1', 'S1·1', [{ name: 'A.retries', outcome: 'passed' }], null, before / 1000 + 50)
    expect(runStamps(database)[0]!.mtimeMs).toBe(before + 50_000)
  })

  test('an outcome other than passed, failed or skipped is refused', () => {
    seed()
    expect(() => testsPut(database, 'PROJ-1', 'S1·1', [{ name: 'A', outcome: 'maybe' }], null)).toThrow('outcome')
  })
})

test('opening a new store waits for another process that holds it', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'forge-store-'))
  const holder = new Database(join(folder, 'forge.db'))
  holder.run('pragma busy_timeout = 5000')
  holder.run('create table held (one integer)')
  holder.run('begin immediate')
  const store = join(import.meta.dir, '..', '..', 'src', 'server', 'store.ts')
  const opener = Bun.spawn([process.execPath, '-e', `const { connect } = await import(${JSON.stringify(store)}); console.log('opening'); connect(${JSON.stringify(folder)}).close()`], { stdout: 'pipe', stderr: 'inherit' })
  await opener.stdout.getReader().read()
  await Bun.sleep(200)
  holder.run('commit')
  holder.close()
  expect(await opener.exited).toBe(0)
})
