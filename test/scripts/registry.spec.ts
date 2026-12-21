import { describe, expect, test } from 'bun:test'
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import type { JsonObject } from '../../src/scripts/json'
import {
  freeSlots, loadRegistry, merge, patch, registryPath, restackOrder, saveRegistry, upsert, type Registry,
} from '../../src/scripts/registry'
import { fill, patchRow, setPlan } from '../../src/scripts/registry-plan'

const SCRIPT = join(import.meta.dir, '..', '..', 'src', 'scripts', 'registry.ts')

function temporaryDirectory(): string {
  return mkdtempSync(join(tmpdir(), 'forge-registry-'))
}

function runCommand(argumentList: string[], options: { input?: string; cwd?: string; env?: Record<string, string> } = {}) {
  const result = spawnSync(process.execPath, [SCRIPT, ...argumentList], {
    input: options.input, cwd: options.cwd, encoding: 'utf8', env: { ...process.env, ...options.env },
  })
  return { status: result.status, stdout: result.stdout, stderr: result.stderr }
}

function showRun(path: string): Registry {
  const result = runCommand([path, 'show'])
  expect(result.status).toBe(0)
  return JSON.parse(result.stdout)
}

function seed(path: string, registry: JsonObject): void {
  saveRegistry(path, registry as Registry)
}

const REGISTRY = {
  parent: 'PROJ-123',
  maxLanes: 4,
  lanes: [
    { id: 'wt-1', subTask: 'PROJ-124', pr: 'S1·1', branch: 'PROJ-123-base', base: 'main', dependsOn: [], state: 'building' },
    { id: 'wt-2', subTask: 'PROJ-124', pr: 'S2·1', branch: 'PROJ-123-retry-cases', base: 'PROJ-123-base', dependsOn: ['wt-1'], state: 'building' },
    { id: 'wt-3', subTask: 'PROJ-124', pr: 'S3·1', branch: 'PROJ-123-y', base: 'PROJ-123-retry-cases', dependsOn: ['wt-2'], state: 'pending' },
    { id: 'wt-5', subTask: 'PROJ-124', pr: 'S5·1', branch: 'PROJ-123-x', base: 'PROJ-123-base', dependsOn: ['wt-1'], state: 'building' },
  ],
} as Registry

const planOf = (registry: Registry) => registry.plan as { done: { criterion: string }[]; prs: { tests?: string[][] }[] }

const LANE = { subTask: 'PROJ-2', pr: 'S1·1', branch: 'PROJ-1-add-queue', base: 'main' }

function withStates(states: string[]): Registry {
  return { parent: null, maxLanes: 4, lanes: states.map((state, index) => ({ id: `wt-${index + 1}`, state })) }
}

function copyOf<Value>(value: Value): Value {
  return JSON.parse(JSON.stringify(value))
}

function exitCode(child: ReturnType<typeof spawn>): Promise<number | null> {
  return new Promise((resolve) => child.on('close', resolve))
}

describe('registry files', () => {
  test('a missing file is an empty registry', () => {
    expect(loadRegistry(join(temporaryDirectory(), 'none.json'))).toEqual({ parent: null, maxLanes: 4, lanes: [] })
  })

  test('a corrupt file raises', () => {
    const path = join(temporaryDirectory(), 'r.json')
    writeFileSync(path, '{')
    expect(() => loadRegistry(path)).toThrow('corrupt registry')
  })

  test('save is atomic and leaves no temporary file', () => {
    const directory = temporaryDirectory()
    const path = join(directory, 'r.json')
    saveRegistry(path, REGISTRY)
    expect(loadRegistry(path)).toEqual(REGISTRY)
    expect(readdirSync(directory)).toEqual(['r.json'])
  })

  test('save creates the parent directory', () => {
    const path = join(temporaryDirectory(), 'forge', 'r.json')
    saveRegistry(path, REGISTRY)
    expect(loadRegistry(path)).toEqual(REGISTRY)
  })

  test('a failed save keeps the existing file and leaves no temporary file', () => {
    const directory = temporaryDirectory()
    const path = join(directory, 'r.json')
    saveRegistry(path, REGISTRY)
    expect(() => saveRegistry(path, { lanes: [{ id: 1n }] } as unknown as Registry)).toThrow(TypeError)
    expect(loadRegistry(path)).toEqual(REGISTRY)
    expect(readdirSync(directory)).toEqual(['r.json'])
  })

  test('the path is under the common dir', () => {
    expect(registryPath('/r/.git', 'PROJ-123')).toBe(join('/r/.git', 'forge', 'PROJ-123.json'))
  })
})

describe('command line', () => {
  test('upsert refuses a lane without an id', () => {
    const registry = { lanes: [{ id: 'wt-1', state: 'building' }] } as unknown as Registry
    expect(() => upsert(registry, { state: 'building' } as never)).toThrow('non-empty id')
    expect(registry.lanes).toHaveLength(1)
  })

  test('concurrent upserts keep every lane', async () => {
    const path = join(temporaryDirectory(), 'r.json')
    const children = [1, 2, 3, 4, 5, 6, 7, 8].map((number) =>
      spawn(process.execPath, [SCRIPT, path, 'upsert', JSON.stringify({ ...LANE, id: `wt-${number}`, state: 'building' })]))
    expect(await Promise.all(children.map(exitCode))).toEqual(Array(8).fill(0))
    expect(showRun(path).lanes.map((lane) => lane.id).sort()).toEqual([1, 2, 3, 4, 5, 6, 7, 8].map((number) => `wt-${number}`))
  })

  test('the run lives in the store, not in the file', () => {
    const directory = temporaryDirectory()
    const path = join(directory, 'PROJ-1.json')
    runCommand([path, 'upsert'], { input: JSON.stringify({ ...LANE, id: 'wt-1', state: 'building' }) })
    expect(existsSync(path)).toBe(false)
    expect(existsSync(join(directory, 'forge.db'))).toBe(true)
    expect(showRun(path).lanes).toEqual([{ ...LANE, id: 'wt-1', state: 'building' }])
  })

  test('a run still in a json file moves into the store on first use', () => {
    const path = join(temporaryDirectory(), 'PROJ-1.json')
    seed(path, REGISTRY)
    runCommand([path, 'patch', 'wt-1'], { input: '{"state": "review"}' })
    expect(existsSync(`${path}.imported`)).toBe(true)
    expect(showRun(path).lanes[0]?.state).toBe('review')
  })

  test('concurrent patches of different fields all survive', async () => {
    const path = join(temporaryDirectory(), 'r.json')
    seed(path, { parent: 'PROJ-1', maxLanes: 4, lanes: [{ ...LANE, id: 'wt-1', state: 'building' }] })
    const patches: Record<string, string> = {
      repo: '/w/acme-api', worktree: '/w/acme-api/.worktrees/x', baseRef: 'refs/remotes/upstream/main', baseSha: 'abc1234',
      prUrl: 'https://github.com/acme/acme-api/pull/1', readyAt: '2026-12-18T10:00:00Z', deferredAt: '2026-12-19T10:00:00Z', prDraftOf: 'wt-2',
    }
    const children = Object.entries(patches).map(([field, value]) => {
      const child = spawn(process.execPath, [SCRIPT, path, 'patch', 'wt-1'], { stdio: ['pipe', 'ignore', 'inherit'] })
      child.stdin.end(JSON.stringify({ [field]: value }))
      return child
    })
    expect(await Promise.all(children.map(exitCode))).toEqual(Array(8).fill(0))
    const lane = showRun(path).lanes[0] ?? {}
    expect(Object.fromEntries(Object.keys(patches).map(field => [field, (lane as Record<string, unknown>)[field]]))).toEqual(patches)
    expect(lane.state).toBe('building')
  })

  test('patch from stdin round trips an apostrophe', () => {
    const path = join(temporaryDirectory(), 'r.json')
    seed(path, { parent: 'PROJ-1', maxLanes: 4, lanes: [{ ...LANE, id: 'wt-1', state: 'building' }] })
    const finding = { summary: "The client's retry already exists", options: ["keep it, don't add one"] }
    const result = runCommand([path, 'patch', 'wt-1'], { input: JSON.stringify({ state: 'stopped', finding }) })
    expect(result.status).toBe(0)
    expect(showRun(path).lanes[0]?.finding).toEqual(finding)
  })

  test('patch of an unknown id fails', () => {
    const path = join(temporaryDirectory(), 'r.json')
    seed(path, REGISTRY)
    const result = runCommand([path, 'patch', 'wt-9'], { input: '{"state": "review"}' })
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('wt-9')
  })

  test('upsert reads stdin without an argument', () => {
    const path = join(temporaryDirectory(), 'r.json')
    const result = runCommand([path, 'upsert'], { input: JSON.stringify({ ...LANE, id: 'wt-1', state: 'stopped', finding: { summary: "it's red" } }) })
    expect(result.status).toBe(0)
    expect(showRun(path).lanes).toEqual([{ ...LANE, id: 'wt-1', state: 'stopped', finding: { summary: "it's red" } }])
  })

  test('set-plan writes the plan and keeps the lanes', () => {
    const plan = { prs: [{ pr: 'S1·1', subTask: 'PROJ-124', base: 'main', criteria: ["Given a 503, when sent, then it's retried"], dependsOn: [] }] }
    const path = join(temporaryDirectory(), 'r.json')
    seed(path, REGISTRY)
    expect(runCommand([path, 'set-plan'], { input: JSON.stringify(plan) }).status).toBe(0)
    const saved = showRun(path)
    expect(saved.plan).toEqual(plan)
    expect(saved.lanes).toEqual(REGISTRY.lanes)
  })

  test('fill through the command prints what it set', () => {
    const path = join(temporaryDirectory(), 'r.json')
    seed(path, { plan: { prs: [] }, lanes: [] } as unknown as Registry)
    const result = runCommand([path, 'fill'], { input: JSON.stringify({ trackerUrl: 'https://example.atlassian.net' }) })
    expect(result.status).toBe(0)
    expect(JSON.parse(result.stdout)).toEqual(['trackerUrl'])
    expect((showRun(path).plan as JsonObject).trackerUrl).toBe('https://example.atlassian.net')
  })

  test('merge through the command', () => {
    const path = join(temporaryDirectory(), 'r.json')
    seed(path, { lanes: [] } as unknown as Registry)
    const result = runCommand([path, 'merge', 'cleanup'], { input: JSON.stringify({ pruned: true }) })
    expect(result.status).toBe(0)
    expect(showRun(path).cleanup).toEqual({ pruned: true })
  })

  test('a wrong command line prints the usage and exits 2', () => {
    const result = runCommand(['nowhere.json', 'nope'])
    expect(result.status).toBe(2)
    expect(result.stderr).toContain('usage: registry.ts')
  })

  test('where is the home folder whatever the cwd', () => {
    const home = temporaryDirectory()
    const result = runCommand(['where', 'PROJ-123'], { cwd: temporaryDirectory(), env: { FORGE_REGISTRY_DIR: home } })
    expect(result.status).toBe(0)
    expect(result.stdout.trim()).toBe(join(home, 'PROJ-123.json'))
  })

  test('where moves a registry left in the repo', () => {
    const home = temporaryDirectory()
    const repository = temporaryDirectory()
    spawnSync('git', ['init', '-q', repository])
    const old = join(repository, '.git', 'forge', 'PROJ-123.json')
    saveRegistry(old, REGISTRY)
    const result = runCommand(['where', 'PROJ-123'], { cwd: repository, env: { FORGE_REGISTRY_DIR: home } })
    expect(result.status).toBe(0)
    expect(loadRegistry(join(home, 'PROJ-123.json'))).toEqual(REGISTRY)
    expect(existsSync(old)).toBe(false)
  })

  test('where never overwrites the home registry', () => {
    const home = temporaryDirectory()
    const repository = temporaryDirectory()
    spawnSync('git', ['init', '-q', repository])
    saveRegistry(join(repository, '.git', 'forge', 'PROJ-123.json'), REGISTRY)
    saveRegistry(join(home, 'PROJ-123.json'), withStates(['merged']))
    runCommand(['where', 'PROJ-123'], { cwd: repository, env: { FORGE_REGISTRY_DIR: home } })
    expect(loadRegistry(join(home, 'PROJ-123.json'))).toEqual(withStates(['merged']))
  })
})

describe('lanes', () => {
  test('free slots', () => {
    expect(freeSlots(withStates(['building', 'review', 'merged', 'pending']))).toBe(2)
  })

  test('dropped and closed lanes hold no slot', () => {
    const registry = withStates(['dropped', 'stopped', 'stopped', 'building'])
    registry.lanes[2] = { ...registry.lanes[2], prClosed: true }
    expect(freeSlots(registry)).toBe(2)
  })

  test('patch merges fields into the entry', () => {
    const registry = { parent: null, maxLanes: 4, lanes: [{ id: 'wt-1', state: 'building', branch: 'b' }] } as Registry
    patch(registry, 'wt-1', { state: 'stopped', stoppedFrom: 'building' })
    expect(registry.lanes).toEqual([{ id: 'wt-1', state: 'stopped', branch: 'b', stoppedFrom: 'building' }])
  })

  test('patch of an unknown id raises', () => {
    expect(() => patch(withStates(['building']), 'wt-9', { state: 'review' })).toThrow('wt-9')
  })

  test('patch cannot change the id', () => {
    expect(() => patch(withStates(['building']), 'wt-1', { id: 'wt-2' })).toThrow('id')
  })

  test('upsert adds then replaces by id', () => {
    const registry = withStates(['building'])
    upsert(registry, { id: 'wt-2', state: 'review' })
    upsert(registry, { id: 'wt-1', state: 'merged' })
    expect(registry.lanes.map((lane) => [lane.id, lane.state])).toEqual([['wt-1', 'merged'], ['wt-2', 'review']])
  })

  test('restack fans out', () => {
    expect(restackOrder(REGISTRY, 'wt-1')).toEqual([
      { id: 'wt-2', branch: 'PROJ-123-retry-cases', newBase: 'main' },
      { id: 'wt-5', branch: 'PROJ-123-x', newBase: 'main' },
    ])
  })

  test('restack of a chain moves only the direct dependent', () => {
    expect(restackOrder(REGISTRY, 'wt-2').map((step) => step.id)).toEqual(['wt-3'])
  })

  test('restack of an unknown id raises', () => {
    expect(() => restackOrder(REGISTRY, 'wt-9')).toThrow('wt-9')
  })
})

describe('plan', () => {
  test('set-plan keeps the parent, tracker and titles', () => {
    const plan = {
      parent: { key: 'PROJ-123', title: 'Retry failed refunds' },
      trackerUrl: 'https://example.atlassian.net',
      prs: [{ pr: 'S1·1', subTask: 'PROJ-124', title: 'Retry on 503', base: 'main', criteria: [], dependsOn: [] }],
    }
    expect(setPlan(withStates([]), plan).plan).toEqual(plan)
  })

  test('set-plan rejects a title that is not text and a parent that is not an object', () => {
    expect(() => setPlan(withStates([]), { prs: [{ pr: 'S1·1', subTask: 'PROJ-124', title: 4 }] })).toThrow('title')
    expect(() => setPlan(withStates([]), { prs: [], parent: 'PROJ-123' })).toThrow('parent')
  })

  test('set-plan keeps the done criteria', () => {
    const plan = { prs: [], done: [{ criterion: 'No service calls the API', by: 'forge', source: 'datadog', how: 'APM spans for 7 days' }] }
    expect(setPlan(withStates([]), plan).plan).toEqual(plan)
    expect(() => setPlan(withStates([]), { prs: [], done: ['no'] })).toThrow('done')
  })

  test('set-plan keeps the done criteria of every sub-task the new plan does not restate', () => {
    const registry = withStates([])
    setPlan(registry, { prs: [], done: [
      { criterion: 'A holds', subTask: 'PROJ-1' }, { criterion: 'B holds', subTask: 'PROJ-2' }, { criterion: 'Ticket holds' },
    ] })
    setPlan(registry, { prs: [], done: [{ criterion: 'B now holds', subTask: 'PROJ-2' }, { criterion: 'C holds', subTask: 'PROJ-3' }] })
    expect(planOf(registry).done.map(criterion => criterion.criterion))
      .toEqual(['A holds', 'B now holds', 'Ticket holds', 'C holds'])
    setPlan(registry, { prs: [] })
    expect(planOf(registry).done).toHaveLength(4)
  })

  test('set-plan moves each verify result with its criterion and drops those of a criterion that changed', () => {
    const registry = withStates([])
    setPlan(registry, { prs: [], done: [{ criterion: 'A holds', subTask: 'PROJ-1' }, { criterion: 'B holds', subTask: 'PROJ-2' }, { criterion: 'D holds', subTask: 'PROJ-2' }, { criterion: 'C holds', subTask: 'PROJ-3' }] })
    merge(registry, 'verify', { 0: 'passed', 1: 'failed', 3: 'passed' })
    setPlan(registry, { prs: [], done: [{ criterion: 'B holds', subTask: 'PROJ-2' }] })
    expect(planOf(registry).done.map(criterion => criterion.criterion)).toEqual(['A holds', 'B holds', 'C holds'])
    expect(registry.verify).toEqual({ 0: 'passed', 1: 'failed', 2: 'passed' })
  })

  test('a row maps each rule to its tests, one list per rule', () => {
    const registry = withStates([])
    setPlan(registry, { prs: [{ pr: 'S1·1', subTask: 'PROJ-2', rules: ['retries', 'gives up'] }] })
    patchRow(registry, 'S1·1', { tests: [['Refunds.Retries_on_503'], ['Refunds.Gives_up_after_3', 'Refunds.Logs_give_up']] })
    expect(planOf(registry).prs[0]!.tests).toEqual([['Refunds.Retries_on_503'], ['Refunds.Gives_up_after_3', 'Refunds.Logs_give_up']])
    expect(() => patchRow(registry, 'S1·1', { tests: [['only one']] })).toThrow('tests and rules')
    expect(() => patchRow(registry, 'S1·1', { tests: ['flat', 'list'] })).toThrow('tests is a list')
  })

  test("set-plan keeps a row's tests when the row comes back with the same rules and no tests", () => {
    const registry = withStates([])
    setPlan(registry, { prs: [{ pr: 'S1·1', rules: ['a'], tests: [['A.a']] }, { pr: 'S2·1', rules: ['b'], tests: [['B.b']] }] })
    setPlan(registry, { prs: [{ pr: 'S1·1', rules: ['a'] }, { pr: 'S2·1', rules: ['b changed'] }, { pr: 'S3·1', rules: ['c'] }] })
    expect(planOf(registry).prs.map(row => row.tests)).toEqual([[['A.a']], undefined, undefined])
  })

  test('set-plan rejects a plan without prs', () => {
    expect(() => setPlan(withStates([]), { rows: [] })).toThrow('prs')
  })

  test('fill sets only what is missing', () => {
    const registry = {
      plan: { prs: [{ pr: 'S1·1', subTask: 'PROJ-124' }, { pr: 'S2·1', subTask: 'PROJ-125', title: 'Kept' }] },
      lanes: [{ id: 'wt-1', prNumber: 41 }, { id: 'wt-2', prUrl: 'https://github.com/o/r/pull/42' }],
    } as unknown as Registry
    const filled = fill(registry, {
      parent: { key: 'PROJ-123', title: 'Retry' },
      trackerUrl: 'https://example.atlassian.net',
      titles: { 'PROJ-124': 'Retry on 503', 'PROJ-125': 'Replaced?' },
      lanes: { 'wt-1': { prUrl: 'https://github.com/o/r/pull/41', repo: '/r' }, 'wt-2': { prUrl: 'https://github.com/o/r/pull/99' } },
    })
    expect(filled).toEqual(['parent', 'trackerUrl', 'title S1·1', 'prUrl wt-1', 'repo wt-1'])
    expect(((registry.plan as JsonObject).prs as JsonObject[])[1]?.title).toBe('Kept')
    expect(registry.lanes[1]?.prUrl).toBe('https://github.com/o/r/pull/42')
  })

  test('fill picks the done status once', () => {
    const registry = { lanes: [], plan: { prs: [] } } as unknown as Registry
    expect(fill(registry, { doneStatus: 'Resolved' })).toEqual(['doneStatus'])
    expect(fill(registry, { doneStatus: 'Closed' })).toEqual([])
    expect((registry.plan as JsonObject).doneStatus).toBe('Resolved')
  })

  test('fill sets a missing pr name and keeps a given one', () => {
    const registry = { lanes: [], plan: { prs: [{ pr: 'S1·1', subTask: 'PROJ-2' }, { pr: 'S1·2', subTask: 'PROJ-2', name: 'Kept' }] } } as unknown as Registry
    expect(fill(registry, { names: { 'S1·1': 'Empty the stack', 'S1·2': 'Other' } })).toEqual(['name S1·1'])
    expect(((registry.plan as JsonObject).prs as JsonObject[]).map((row) => row.name)).toEqual(['Empty the stack', 'Kept'])
  })

  test('fill keeps sub-tasks without a pr and their status', () => {
    const registry = { lanes: [], plan: { prs: [{ pr: 'S1·1', subTask: 'PROJ-2' }] } } as unknown as Registry
    fill(registry, { tasks: [{ key: 'PROJ-2', status: 'open' }, { key: 'PROJ-3', title: 'Archive the pipeline', status: 'open' }] })
    const plan = registry.plan as JsonObject
    expect(plan.tasks).toEqual([{ key: 'PROJ-3', title: 'Archive the pipeline', status: 'open' }])
    expect(fill(registry, { tasks: [{ key: 'PROJ-3', status: 'done' }] })).toEqual(['status PROJ-3'])
    expect((plan.tasks as JsonObject[])[0]?.status).toBe('done')
  })
})

describe('merge and row', () => {
  test('merge keeps other sub-tasks and environments', () => {
    const registry = { lanes: [] } as unknown as Registry
    merge(registry, 'deploy', { 'PROJ-2': { testing: 'done' } })
    merge(registry, 'deploy', { 'PROJ-2': { acceptance: 'running' }, 'PROJ-3': { testing: 'done' } })
    expect(registry.deploy).toEqual({ 'PROJ-2': { testing: 'done', acceptance: 'running' }, 'PROJ-3': { testing: 'done' } })
    merge(registry, 'verify', { 0: 'passed' })
    expect(registry.verify).toEqual({ 0: 'passed' })
  })

  test('merge records a gap then its sub-tasks', () => {
    const registry = { lanes: [] } as unknown as Registry
    merge(registry, 'gaps', { 0: { gap: 'The cart page still reads the old flag', found: 'implement', state: 'planning' } })
    merge(registry, 'gaps', { 0: { state: 'planned', subTasks: ['PROJ-203'] } })
    expect((registry.gaps as JsonObject)['0']).toEqual({ gap: 'The cart page still reads the old flag', found: 'implement', state: 'planned', subTasks: ['PROJ-203'] })
  })

  test('merge records the deploy watcher then clears it', () => {
    const registry = { lanes: [] } as unknown as Registry
    merge(registry, 'watchers', { deploy: { kind: 'session', id: 'local_1' } })
    expect((registry.watchers as JsonObject).deploy).toEqual({ kind: 'session', id: 'local_1' })
    merge(registry, 'watchers', { deploy: null })
    expect((registry.watchers as JsonObject).deploy).toBeNull()
  })

  test('merge takes only life-cycle records', () => {
    expect(() => merge({ lanes: [] } as unknown as Registry, 'lanes', {})).toThrow('merge takes one of')
  })

  test('row holds a pr and orders a deploy first', () => {
    const registry = { lanes: [], plan: { prs: [{ pr: 'S1·1', subTask: 'P' }, { pr: 'S1·2', subTask: 'P' }] } } as unknown as Registry
    const rows = (registry.plan as JsonObject).prs as JsonObject[]
    patchRow(registry, 'S1·2', { hold: 'Wait for the platform team', mergeAfter: { pr: 'S1·1', deployedTo: 'production' } })
    expect(rows[1]?.mergeAfter).toEqual({ pr: 'S1·1', deployedTo: 'production' })
    patchRow(registry, 'S1·2', { hold: null })
    expect(rows[1]).not.toHaveProperty('hold')
    expect(() => patchRow(registry, 'S1·2', { base: 'main' })).toThrow('row takes only')
    expect(() => patchRow(registry, 'S1·2', { mergeAfter: { pr: 'S9·9', deployedTo: 'production' } })).toThrow('mergeAfter is')
  })

  test('row takes an agreed change to criteria and rules', () => {
    const registry = { lanes: [], plan: { prs: [{ pr: 'S1·1', subTask: 'P', criteria: ['old'], rules: ['When old, then x.'] }] } } as unknown as Registry
    const rule = 'When the quantity is 0, the answer is INVALID_QUANTITY.'
    patchRow(registry, 'S1·1', { criteria: ['Given quantity 0, then INVALID_QUANTITY'], rules: [rule] })
    expect(copyOf((registry.plan as JsonObject).prs as JsonObject[])[0]?.rules).toEqual([rule])
    expect(() => patchRow(registry, 'S1·1', { rules: ['a', 'b'] })).toThrow('same length')
    expect(() => patchRow(registry, 'S1·1', { criteria: 'one' })).toThrow('list of text')
  })

  test('row takes the Gherkin steps of each rule, one scenario per rule', () => {
    const registry = { lanes: [], plan: { prs: [{ pr: 'S1·1', subTask: 'P', criteria: ['old'], rules: ['When old, then x.'] }] } } as unknown as Registry
    const steps = [['Given a basket', 'When the quantity is 0', 'Then the answer is INVALID_QUANTITY']]
    patchRow(registry, 'S1·1', { steps })
    expect(copyOf((registry.plan as JsonObject).prs as JsonObject[])[0]?.steps).toEqual(steps)
    expect(() => patchRow(registry, 'S1·1', { steps: [['Given a'], ['Given b']] })).toThrow('same length')
    expect(() => patchRow(registry, 'S1·1', { steps: ['Given a'] })).toThrow('Gherkin lines per rule')
  })
})
