import { Database } from 'bun:sqlite'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

import {
  asList, asObject, isObject, isText, isTruthy, RegistryError, textOrNull,
  type JsonObject, type JsonValue,
} from '../scripts/json'
import {
  emptyRegistry, freeSlots, homeDir, merge, patch, restackOrder, upsert, type Registry,
} from '../scripts/registry'
import { fill, patchRow, setPlan } from '../scripts/registry-plan'
import { tidyRegistry } from '../scripts/registry-tidy'
import { registryProblems } from '../scripts/schema'

export type RunStamp = { key: string; mtimeMs: number }
export type RunSummary = RunStamp & { registry: Registry; facts: JsonObject; tests: JsonObject; live: string[]; refreshAt: number | null }
export type StoreEvent = { id: number; run: string; ts: number; kind: string; text: string }
export type Fact = { facet: JsonObject | null; readAt: number; ok: boolean; why: string | null; link: string | null }
export type LeaseState = { held: boolean; owner: string; until: number }
export type FactsPutOptions = { ok?: boolean; why?: string | null; link?: string | null; now?: number }
export type RunStatus = { registry: Registry; live: string[]; facts: JsonObject; tests: JsonObject; refreshAt: number | null }
export type TestResult = { name: string; outcome: string }
type PullRequestRef = { id: string; url: string | null }
type DeployRow = { pullRequestUrl: string; environment: string; state: string }

const ENVIRONMENTS: readonly string[] = ['testing', 'acceptance', 'production']
const COMMANDS: readonly string[] = ['upsert', 'patch', 'set-plan', 'fill', 'merge', 'row', 'slots', 'restack']
const BUSY_TIMEOUT_MILLISECONDS = 15000
const BUSY_RETRY_MILLISECONDS = 20
const SCHEMA = `
create table if not exists runs (key text primary key, registry text not null, at real not null);
create table if not exists facts (pr_url text not null, adapter text not null, facet text, read_at real not null,
  ok integer not null, why text, link text, primary key (pr_url, adapter));
create table if not exists deploys (pr_url text not null, track text not null, env text not null, state text not null,
  build_number text, build_url text, since real not null, primary key (pr_url, track, env));
create table if not exists events (id integer primary key autoincrement, run text not null, ts real not null,
  kind text not null, text text not null, seen integer not null default 0);
create table if not exists leases (name text primary key, owner text not null, until real not null);
create table if not exists refreshes (key text primary key, at real not null);
create table if not exists tests (run text not null, pr text not null, name text not null, outcome text not null,
  at real not null, agent text, primary key (run, pr, name));
create table if not exists sessions (id text primary key, cwd text not null, branch text, ticket text, seen_at real not null);
create table if not exists chats (session text primary key, state text not null, note text not null, since real not null, done real, messages text not null, at real not null);
create table if not exists review_drafts (id text primary key, worktree text not null, draft text not null, prompt text, at real not null);
create table if not exists review_prompts (id text primary key, session text not null, text text not null, at real not null);
create table if not exists jira_items (key text primary key, item text not null, read_at real not null);
create table if not exists jira_source (name text primary key, value text not null);
`

export function home(): string {
  return homeDir()
}

function nowInSeconds(): number {
  return Date.now() / 1000
}

function useWriteAheadLog(database: Database): void {
  const deadline = Date.now() + BUSY_TIMEOUT_MILLISECONDS
  while (true) {
    try {
      database.run('pragma journal_mode = wal')
      return
    } catch (error) {
      const isBusy = error instanceof Error && 'code' in error && String(error.code).startsWith('SQLITE_BUSY')
      if (!isBusy || Date.now() > deadline) throw error
      Bun.sleepSync(BUSY_RETRY_MILLISECONDS)
    }
  }
}

export function connect(directory?: string): Database {
  const folder = directory || home()
  mkdirSync(folder, { recursive: true })
  const database = new Database(join(folder, 'forge.db'))
  database.run(`pragma busy_timeout = ${BUSY_TIMEOUT_MILLISECONDS}`)
  useWriteAheadLog(database)
  database.exec(SCHEMA)
  const columns = database.query<{ name: string }, []>('pragma table_info(facts)').all()
  if (!columns.some((column) => column.name === 'link')) database.run('alter table facts add column link text')
  return database
}

export function inTransaction<Result>(database: Database, work: () => Result): Result {
  database.run('begin immediate')
  try {
    const result = work()
    database.run('commit')
    return result
  } catch (error) {
    database.run('rollback')
    throw error
  }
}

function loadRun(database: Database, key: string): Registry {
  const row = database.query<{ registry: string }, [string]>('select registry from runs where key=?').get(key)
  return row ? (tidyRegistry(JSON.parse(row.registry)) as Registry) : emptyRegistry()
}

const SCHEMA_PROBLEMS_SHOWN = 10

export function checkRegistry(registry: Registry): void {
  const problems = registryProblems(registry)
  if (problems.length === 0) return
  const more = problems.length > SCHEMA_PROBLEMS_SHOWN ? `\n…and ${problems.length - SCHEMA_PROBLEMS_SHOWN} more` : ''
  throw new RegistryError(`the write breaks schemas/registry.schema.json, so nothing was stored:\n${problems.slice(0, SCHEMA_PROBLEMS_SHOWN).join('\n')}${more}`)
}

export function tidyRuns(database: Database): string[] {
  const rows = database.query<{ key: string; registry: string; at: number }, []>('select key, registry, at from runs').all()
  return rows.flatMap(row => {
    const tidied = JSON.stringify(tidyRegistry(JSON.parse(row.registry)))
    if (tidied === row.registry) return []
    database.run('update runs set registry=? where key=?', [tidied, row.key])
    return [row.key]
  })
}

export function saveRun(database: Database, key: string, registry: Registry, now?: number): void {
  database.run(
    'insert into runs(key, registry, at) values(?,?,?) on conflict(key) do update set registry=excluded.registry, at=excluded.at',
    [key, JSON.stringify(registry), now || nowInSeconds()],
  )
}

function requireObject(payload: JsonObject | null): JsonObject {
  if (!payload) throw new RegistryError('expected a JSON object')
  return payload
}

function runCommand(registry: Registry, command: string, argument: string, payload: JsonObject | null): JsonValue {
  switch (command) {
    case 'upsert': upsert(registry, requireObject(payload)); return null
    case 'patch': patch(registry, argument, requireObject(payload)); return null
    case 'set-plan': setPlan(registry, payload); return null
    case 'fill': return fill(registry, requireObject(payload))
    case 'merge': merge(registry, argument, payload); return null
    case 'row': patchRow(registry, argument, requireObject(payload)); return null
    case 'slots': return freeSlots(registry)
    default: return restackOrder(registry, argument)
  }
}

export function apply(database: Database, key: string, command: string, argument: string | null, payload: JsonObject | null): JsonValue {
  if (!COMMANDS.includes(command)) throw new RegistryError(`unknown command ${command}`)
  return inTransaction(database, () => {
    const registry = loadRun(database, key)
    const result = runCommand(registry, command, argument ?? '', payload)
    if (command !== 'slots' && command !== 'restack') {
      checkRegistry(registry)
      saveRun(database, key, registry)
    }
    return result
  })
}

function pullRequestsBySubTask(registry: Registry): Map<string, PullRequestRef[]> {
  const lanes = asList(registry.lanes).filter(isObject)
  const urlOf = (pullRequest: string): string | null =>
    textOrNull(lanes.find((lane) => lane.pr === pullRequest && lane.state !== 'dropped' && isTruthy(lane.prUrl))?.prUrl)
  const result = new Map<string, PullRequestRef[]>()
  const seen = new Set<string>()
  const add = (subTask: string, reference: PullRequestRef): void => {
    result.set(subTask, [...(result.get(subTask) ?? []), reference])
    seen.add(reference.id)
  }
  for (const row of asList(asObject(registry.plan).prs).filter(isObject)) {
    if (isText(row.subTask) && row.subTask && isText(row.pr) && row.pr) add(row.subTask, { id: row.pr, url: urlOf(row.pr) })
  }
  for (const lane of lanes) {
    if (isText(lane.pr) && lane.pr && isText(lane.subTask) && lane.subTask && !seen.has(lane.pr) && lane.state !== 'dropped') {
      add(lane.subTask, { id: lane.pr, url: textOrNull(lane.prUrl) })
    }
  }
  return result
}

function environmentsOf(registry: Registry): string[] {
  const configured = asList(asObject(registry.plan).environments).filter(isText)
  return configured.length > 0 ? configured : [...ENVIRONMENTS]
}

function rollup(states: string[]): string {
  if (states.every((state) => state === 'done')) return 'done'
  if (states.includes('failed')) return 'failed'
  if (states.includes('running') || states.includes('queued')) return 'running'
  if (states.includes('waiting')) return 'waiting'
  return 'pending'
}

function deploysOf(database: Database, registry: Registry): Record<string, Record<string, string>> {
  const environments = environmentsOf(registry)
  const result: Record<string, Record<string, string>> = {}
  for (const [subTask, pullRequests] of pullRequestsBySubTask(registry)) {
    const urls = pullRequests.map((reference) => reference.url).filter((url): url is string => url !== null)
    if (urls.length === 0) continue
    const marks = urls.map(() => '?').join(',')
    const rows = database
      .query<DeployRow, string[]>(`select pr_url as pullRequestUrl, env as environment, state from deploys where pr_url in (${marks})`)
      .all(...urls)
    if (rows.length === 0) continue
    result[subTask] = Object.fromEntries(environments.map((environment) => {
      const states = pullRequests.flatMap(({ url }) => {
        const found = rows.filter((row) => row.pullRequestUrl === url && row.environment === environment)
        return found.length > 0 ? found.map((row) => row.state) : ['pending']
      })
      return [environment, rollup(states)]
    }))
  }
  return result
}

export function show(database: Database, key: string): Registry {
  const registry = loadRun(database, key)
  const derived = deploysOf(database, registry)
  if (Object.keys(derived).length > 0) registry.deploy = { ...asObject(registry.deploy), ...derived }
  return registry
}

type FactRow = { facet: string | null; readAt: number; ok: number; why: string | null; link: string | null }

export function fact(database: Database, url: string, adapter: string): Fact | null {
  const row = database
    .query<FactRow, [string, string]>('select facet, read_at as readAt, ok, why, link from facts where pr_url=? and adapter=?')
    .get(url, adapter)
  if (!row) return null
  return { facet: row.facet ? JSON.parse(row.facet) : null, readAt: row.readAt, ok: Boolean(row.ok), why: row.why, link: row.link }
}

function factsOf(database: Database, registry: Registry): JsonObject {
  const urls = [...pullRequestsBySubTask(registry).values()].flat().map((reference) => reference.url).filter((url): url is string => url !== null)
  return Object.fromEntries(urls.map((url) => {
    const adapters = database.query<{ adapter: string }, [string]>('select adapter from facts where pr_url=?').all(url)
    return [url, Object.fromEntries(adapters.map(({ adapter }) => [adapter, fact(database, url, adapter) as unknown as JsonValue]))]
  }))
}

export function status(database: Database, key: string): RunStatus {
  const registry = show(database, key)
  const environments = environmentsOf(registry)
  const deploy = asObject(registry.deploy)
  const last = environments.at(-1)
  const live = [...pullRequestsBySubTask(registry).keys()].filter((subTask) => last !== undefined && asObject(deploy[subTask])[last] === 'done')
  const refresh = database.query<{ at: number }, [string]>('select at from refreshes where key=?').get(key)
  return { registry, live, facts: factsOf(database, registry), tests: testsOf(database, key), refreshAt: refresh ? refresh.at : null }
}

const OUTCOMES: readonly string[] = ['passed', 'failed', 'skipped']

function testsOf(database: Database, key: string): JsonObject {
  const byRow: Record<string, JsonObject> = {}
  for (const row of database.query<{ pr: string; name: string; outcome: string; at: number; agent: string | null }, [string]>(
    'select pr, name, outcome, at, agent from tests where run=? order by pr, name').all(key)) {
    (byRow[row.pr] ??= {})[row.name] = { outcome: row.outcome, at: row.at, agent: row.agent }
  }
  return byRow
}

export function testsPut(database: Database, key: string, pullRequest: string, results: TestResult[], agent: string | null, now = nowInSeconds()): null {
  const refused = results.find((result) => !OUTCOMES.includes(result.outcome))
  if (refused) throw new RegistryError(`a test outcome is passed, failed or skipped, not ${refused.outcome}`)
  inTransaction(database, () => {
    const put = database.prepare('insert into tests values(?,?,?,?,?,?) on conflict(run, pr, name) do update set outcome=excluded.outcome, at=excluded.at, agent=excluded.agent')
    for (const result of results) put.run(key, pullRequest, result.name, result.outcome, now, agent)
  })
  return null
}

type Owner = { run: string; name: string; environments: string[] }

function ownerOf(database: Database, url: string): Owner | null {
  for (const run of database.query<{ key: string; registry: string }, []>('select key, registry from runs').all()) {
    const registry = JSON.parse(run.registry) as Registry
    const lane = asList(registry.lanes).filter(isObject).find((candidate) => candidate.prUrl === url)
    if (lane) {
      const row = asList(asObject(registry.plan).prs).filter(isObject).find((candidate) => candidate.pr === lane.pr)
      const name = row?.name || lane.pr
      return { run: run.key, name: String(name), environments: environmentsOf(registry) }
    }
  }
  return null
}

function describeChange(name: string, environment: string, state: string, isLast: boolean): string | null {
  if (state === 'failed') return `${name} failed in ${environment}.`
  if (state === 'waiting') return `${name} is merged, but nobody started its deploy in ${environment}.`
  if (state === 'done' && isLast) return `${name} is live in ${environment}.`
  return null
}

function bindable(value: JsonValue | undefined): string | number | null {
  return isText(value) || typeof value === 'number' ? value : null
}

function syncDeploys(database: Database, url: string, facet: JsonObject, now: number): void {
  const previous = new Map<string, string>()
  for (const row of database.query<{ track: string; env: string; state: string }, [string]>('select track, env, state from deploys where pr_url=?').all(url)) {
    previous.set(JSON.stringify([row.track, row.env]), row.state)
  }
  database.run('delete from deploys where pr_url=?', [url])
  const owner = ownerOf(database, url)
  for (const track of asList(facet.tracks).filter(isObject)) {
    const name = isTruthy(track.name) ? String(track.name) : ''
    for (const [environment, cell] of Object.entries(asObject(track.env))) {
      const state = asObject(cell).state
      if (!isText(state)) throw new RegistryError(`deploy state missing for ${name} ${environment}`)
      const build = asObject(asObject(cell).build)
      const was = previous.get(JSON.stringify([name, environment]))
      database.run('insert into deploys values(?,?,?,?,?,?,?)', [url, name, environment, state, bindable(build.number), bindable(build.url), now])
      if (owner && was !== undefined && was !== state) {
        const text = describeChange(owner.name, environment, state, environment === owner.environments.at(-1))
        if (text) database.run('insert into events(run, ts, kind, text) values(?,?,?,?)', [owner.run, now, 'deploy', text])
      }
    }
  }
}

function tellNewComments(database: Database, url: string, before: JsonObject, after: JsonObject, now: number): void {
  if (!Array.isArray(before.threads)) return
  const known = new Set(asList(before.threads).filter(isObject).map(thread => thread.url))
  const fresh = asList(after.threads).filter(isObject).filter(thread => thread.status === 'open' && isText(thread.url) && !known.has(thread.url))
  const owner = fresh.length ? ownerOf(database, url) : null
  if (!owner) return
  const high = fresh.filter(thread => thread.severity === 'high').length
  const text = `${fresh.length} new review comment${fresh.length === 1 ? '' : 's'} on ${owner.name}${high ? `, ${high} high` : ''}.`
  database.run('insert into events(run, ts, kind, text) values(?,?,?,?)', [owner.run, now, 'comment', text])
}

export function factsPut(
  database: Database, url: string, adapter: string, facet: JsonObject | null | undefined, options: FactsPutOptions = {},
): null {
  const now = options.now ?? nowInSeconds()
  inTransaction(database, () => {
    const old = database.query<{ facet: string | null }, [string, string]>('select facet from facts where pr_url=? and adapter=?').get(url, adapter)
    const kept = facet ?? (old?.facet ? (JSON.parse(old.facet) as JsonObject) : null)
    database.run(
      'insert into facts(pr_url, adapter, facet, read_at, ok, why, link) values(?,?,?,?,?,?,?) '
      + 'on conflict(pr_url, adapter) do update set facet=excluded.facet, '
      + 'read_at=excluded.read_at, ok=excluded.ok, why=excluded.why, link=excluded.link',
      [url, adapter, kept ? JSON.stringify(kept) : null, now, (options.ok ?? true) ? 1 : 0, options.why ?? null, options.link ?? null],
    )
    if (adapter === 'teamcity' && facet) syncDeploys(database, url, facet, now)
    if (adapter === 'github' && facet && old?.facet) tellNewComments(database, url, asObject(JSON.parse(old.facet)), facet, now)
  })
  return null
}

export function events(database: Database, since = 0): StoreEvent[] {
  return database
    .query<StoreEvent, [number]>('select id, run, ts, kind, text from events where seen=0 and id>? order by id')
    .all(since)
}

export function eventsTake(database: Database): StoreEvent[] {
  return inTransaction(database, () => {
    const taken = events(database)
    eventsSeen(database, taken.map(storeEvent => storeEvent.id))
    return taken
  })
}

export type SessionRow = { id: string; cwd: string; branch: string | null; ticket: string | null; seenAt: number }
export const SESSION_GONE_SECONDS = 120

export function sessionSeen(database: Database, session: { id: string; cwd: string; branch?: string | null; ticket?: string | null }, now = nowInSeconds()): SessionRow[] {
  database.run(
    'insert into sessions values(?,?,?,?,?) on conflict(id) do update set cwd=excluded.cwd, branch=excluded.branch, ticket=excluded.ticket, seen_at=excluded.seen_at',
    [session.id, session.cwd, session.branch ?? null, session.ticket ?? null, now],
  )
  return liveSessions(database, now)
}

export function liveSessions(database: Database, now = nowInSeconds()): SessionRow[] {
  database.run('delete from sessions where seen_at < ?', [now - SESSION_GONE_SECONDS])
  return database.query<SessionRow, []>('select id, cwd, branch, ticket, seen_at as seenAt from sessions order by seen_at desc').all()
}

export type JiraShare = { source?: JsonValue; site?: string; items: Record<string, JsonValue> }

export function jiraPut(database: Database, share: { source?: JsonValue; site?: string; items?: JsonValue[] }, now = nowInSeconds()): null {
  inTransaction(database, () => {
    if (share.source !== undefined) database.run('insert into jira_source values(?,?) on conflict(name) do update set value=excluded.value', ['source', JSON.stringify(share.source)])
    if (share.site !== undefined) database.run('insert into jira_source values(?,?) on conflict(name) do update set value=excluded.value', ['site', JSON.stringify(share.site)])
    const put = database.prepare('insert into jira_items values(?,?,?) on conflict(key) do update set item=excluded.item, read_at=excluded.read_at')
    for (const item of share.items ?? []) if (isObject(item) && isText(item.key)) put.run(item.key, JSON.stringify(item), now)
  })
  return null
}

export function jiraGet(database: Database): JiraShare {
  const named = Object.fromEntries(database.query<{ name: string; value: string }, []>('select name, value from jira_source').all().map(row => [row.name, JSON.parse(row.value) as JsonValue]))
  const items = Object.fromEntries(database.query<{ key: string; item: string }, []>('select key, item from jira_items').all().map(row => [row.key, JSON.parse(row.item) as JsonValue]))
  return { ...(named.source !== undefined ? { source: named.source } : {}), ...(isText(named.site) ? { site: named.site } : {}), items }
}

export function eventsSeen(database: Database, ids: number[]): null {
  const update = database.prepare('update events set seen=1 where id=?')
  for (const id of ids) update.run(id)
  return null
}

const LOADED_AT = /^(\d+)-/

const loadedAt = (owner: string): number => Number(LOADED_AT.exec(owner)?.[1] ?? 0)

export function lease(database: Database, name: string, owner: string, ttl: number, now = nowInSeconds(), take = false): LeaseState {
  return inTransaction(database, () => {
    const current = database.query<{ owner: string; until: number }, [string]>('select owner, until from leases where name=?').get(name)
    if (current === null || current.owner === owner || current.until <= now || take || loadedAt(owner) > loadedAt(current.owner)) {
      database.run(
        'insert into leases values(?,?,?) on conflict(name) do update set owner=excluded.owner, until=excluded.until',
        [name, owner, now + ttl],
      )
      return { held: true, owner, until: now + ttl }
    }
    return { held: false, owner: current.owner, until: current.until }
  })
}

export function refresh(database: Database, key: string, now = nowInSeconds()): null {
  database.run('insert into refreshes values(?,?) on conflict(key) do update set at=excluded.at', [key, now])
  return null
}

function stampOf(database: Database, key: string, changedAt: number, facts: JsonObject): number {
  const urls = Object.keys(facts)
  const marks = urls.map(() => '?').join(',')
  const newest = urls.length > 0
    ? database.query<{ newest: number | null }, string[]>(`select max(read_at) as newest from facts where pr_url in (${marks})`).get(...urls)?.newest
    : null
  const tested = database.query<{ newest: number | null }, [string]>('select max(at) as newest from tests where run=?').get(key)?.newest
  return Math.max(changedAt, newest ?? 0, tested ?? 0) * 1000
}

function runRows(database: Database): { key: string; at: number }[] {
  return database.query<{ key: string; at: number }, []>('select key, at from runs order by key').all()
}

export function runStamps(database: Database): RunStamp[] {
  return runRows(database).map(({ key, at }) => ({ key, mtimeMs: stampOf(database, key, at, status(database, key).facts) }))
}

export function runs(database: Database): RunSummary[] {
  return runRows(database).map(({ key, at }) => {
    const current = status(database, key)
    return {
      key, mtimeMs: stampOf(database, key, at, current.facts), registry: current.registry,
      facts: current.facts, tests: current.tests, live: current.live, refreshAt: current.refreshAt,
    }
  })
}
