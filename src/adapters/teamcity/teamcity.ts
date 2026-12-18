import type { Adapter, Ctx, PipelineEntry, PrRef, Result, Why } from '../adapter'
import type { Signal } from '../github/parse'
import { type StateReader, UNMAPPED } from '../../state/vendor-states'
import { type Build, type DeployFacet, deployFacet, type TrackBuilds } from './rule'

export const TOKENS: Record<string, string> = {
  'teamcity.tooling.aws.cool.blue': 'TEAMCITY_TOKEN_WORKLOADS',
  'teamcity.coolblue.eu': 'TEAMCITY_TOKEN_LEGACY',
}

const DAY = 86_400_000
const STEPS_MS = 6 * 3_600_000

const tokenPage = (server: string) => `https://${server}/profile.html?item=accessTokens`

class Refused extends Error {
  constructor(readonly why: Why, readonly detail?: string, readonly link?: string) { super(detail ?? why) }
}

const merge = (pullRequest: PrRef) => {
  const group = pullRequest.facts.github?.facet as Partial<Signal> | undefined
  return group?.state === 'merged' && group.mergeCommit ? { sha: group.mergeCommit, at: group.mergedAt ? Date.parse(group.mergedAt) : NaN } : undefined
}

const TEAMCITY_DATE = /^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)([+-]\d\d)(\d\d)$/u

const tcDate = (text: unknown): number | undefined => {
  const match = typeof text === 'string' ? TEAMCITY_DATE.exec(text) : null
  return match ? Date.parse(`${match[1]}-${match[2]}-${match[3]}T${match[4]}:${match[5]}:${match[6]}${match[7]}:${match[8]}`) : undefined
}

type Raw = { id?: unknown; number?: unknown; state?: unknown; status?: unknown; webUrl?: unknown; queuedDate?: unknown; startDate?: unknown; finishDate?: unknown; revisions?: { revision?: { version?: string }[] } }

const toBuild = (raw: Raw, read: StateReader): Build | null => {
  const state = read('teamcity', 'state', raw.state)
  const status = read('teamcity', 'status', raw.status)
  if (!state || state === UNMAPPED || (state === 'finished' && status === 'unknown')) return null
  return {
    id: String(raw.id), number: String(raw.number ?? raw.id), state,
    ...(status ? { status } : {}),
    ...(raw.revisions?.revision?.[0]?.version ? { revision: raw.revisions.revision[0].version } : {}),
    ...(typeof raw.webUrl === 'string' ? { url: raw.webUrl } : {}),
    ...(tcDate(raw.queuedDate) !== undefined ? { queuedAt: tcDate(raw.queuedDate)! } : {}),
    ...(tcDate(raw.startDate) !== undefined ? { startedAt: tcDate(raw.startDate)! } : {}),
    ...(tcDate(raw.finishDate) !== undefined ? { finishedAt: tcDate(raw.finishDate)! } : {}),
  }
}

const get = (context: Ctx, server: string, token: string, path: string): Promise<unknown> => {
  const url = `https://${server}/app/rest/${path}`
  const hit = context.cache.get(url)
  if (hit) return hit
  const read = (async () => {
    const response = await context.host.fetch(url, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } })
      .catch(() => { throw new Refused('unreachable', `${server} did not answer`) })
    if (response.status === 401 || response.status === 403) throw new Refused('unauthorised', `${server} refused the token`, tokenPage(server))
    if (!response.ok) throw new Refused('unreachable', `${server} answered ${response.status}`)
    try { return JSON.parse(response.text) } catch { throw new Refused('unknown', `${server} sent something that is not JSON`) }
  })()
  context.cache.set(url, read)
  return read
}

type BuildType = { id: string; name: string; type?: string; 'snapshot-dependencies'?: { 'snapshot-dependency'?: { 'source-buildType'?: { id?: string } }[] } }

export const stepsOf = (types: BuildType[]): Record<string, string> => {
  const ids = new Set(types.map(type => type.id))
  const needs = new Map(types.map(type => [type.id,
    (type['snapshot-dependencies']?.['snapshot-dependency'] ?? []).flatMap(dependency => dependency['source-buildType']?.id ?? []).filter(id => ids.has(id))]))
  const chained = new Set([...needs].flatMap(([id, sources]) => (sources.length ? [id, ...sources] : [])))
  const kept = chained.size ? types.filter(type => chained.has(type.id)) : types
  const depth = (id: string, seen: Set<string> = new Set()): number =>
    seen.has(id) ? 0 : Math.max(-1, ...(needs.get(id) ?? []).map(source => depth(source, new Set([...seen, id])))) + 1
  const ordered = kept.map((type, index) => ({ type, index, depth: depth(type.id) })).sort((first, second) => first.depth - second.depth || first.index - second.index)
  return Object.fromEntries(ordered.map(({ type }) => [type.name, type.id]))
}

type Steps = { ids: Record<string, string>; kinds: Record<string, string> }

export const stepKinds = (types: BuildType[], read: Ctx['read']): Record<string, string> =>
  Object.fromEntries(types.flatMap(type => {
    const kind = read('teamcity', 'type', type.type)
    return kind ? [[type.name, kind]] : []
  }))

const projectSteps = (context: Ctx, entry: PipelineEntry, token: string): Promise<Steps> => {
  const key = `steps:${entry.server}/${entry.project}`
  const kept = context.lasting?.get(key)
  if (kept && context.now - kept.at < STEPS_MS) return kept.value as Promise<Steps>
  const fields = 'buildType(id,name,type,snapshot-dependencies(snapshot-dependency(source-buildType(id))))'
  const value = get(context, entry.server, token, `projects/id:${entry.project}/buildTypes?fields=${fields}`)
    .then(found => {
      const types = (found as { buildType?: BuildType[] }).buildType ?? []
      return { ids: stepsOf(types), kinds: stepKinds(types, context.read) }
    })
  context.lasting?.set(key, { at: context.now, value })
  value.catch(() => context.lasting?.delete(key))
  return value
}

const configurations = async (context: Ctx, entry: PipelineEntry, token: string, repo: string): Promise<Steps> => {
  const steps = await projectSteps(context, entry, token)
  if (Object.keys(steps.ids).length) return steps
  if (entry.environments) return { ids: entry.environments, kinds: {} }
  throw new Refused('unmapped', `TeamCity lists no build configuration in ${entry.project}: fix the project for ${repo} in pipelines.json`)
}

const buildsOf = async (context: Ctx, entry: PipelineEntry, token: string, id: string): Promise<Build[]> => {
  const fields = 'build(id,number,state,status,webUrl,queuedDate,startDate,finishDate,revisions(revision(version)))'
  const queue = (await get(context, entry.server, token, `buildQueue?locator=buildType:(id:${id})&fields=${fields}`)) as { build?: Raw[] }
  const done = (await get(context, entry.server, token, `builds?locator=buildType:(id:${id}),running:any,canceled:any,count:30&fields=${fields}`)) as { build?: Raw[] }
  return [...(queue.build ?? []), ...(done.build ?? [])].flatMap(raw => toBuild(raw, context.read) ?? [])
}

const syncRepo = async (context: Ctx, repo: string) => {
  if (context.fetched.has(repo)) return
  context.fetched.add(repo)
  await context.host.run(['git', '-C', repo, 'fetch', '--quiet', 'origin']).catch(() => undefined)
}

export const teamcity: Adapter = {
  id: 'teamcity',
  applies: pullRequest => merge(pullRequest) !== undefined,
  read: async (pullRequest, context): Promise<Result<DeployFacet>> => {
    const match = merge(pullRequest)!
    const repo = (pullRequest.repo ?? '').split('/').filter(Boolean).at(-1)
    const mapped = repo ? context.pipelines[repo] : undefined
    if (!repo || !mapped) return { ok: false, why: 'unmapped', detail: `no pipeline is mapped for ${repo ?? 'this repo'}: add it to ~/.forge/config/pipelines.json` }
    if ('none' in mapped) return { ok: true, facet: { tracks: [], none: true } }
    const entries = Array.isArray(mapped) ? mapped : [mapped]
    try {
      await syncRepo(context, pullRequest.repo!)
      const contains = async (sha: string, revision: string) =>
        (await context.host.run(['git', '-C', pullRequest.repo!, 'merge-base', '--is-ancestor', sha, revision]).catch(() => ({ exitCode: 1 }))).exitCode === 0
      const tracks: TrackBuilds[] = []
      for (const entry of entries) {
        const token = await context.host.token(entry.server)
        if (!token) throw new Refused('notoken', TOKENS[entry.server] ? `set ${TOKENS[entry.server]} to a read-only TeamCity token` : `forge has no token variable for ${entry.server}`, tokenPage(entry.server))
        const { ids, kinds } = await configurations(context, entry, token, repo)
        const envs: Record<string, Build[]> = {}
        for (const [env, id] of Object.entries(ids)) envs[env] = await buildsOf(context, entry, token, id)
        tracks.push({ ...(entry.track ? { name: entry.track } : {}), envs, kinds })
      }
      return { ok: true, facet: await deployFacet(tracks, { sha: match.sha, at: Number.isNaN(match.at) ? context.now : match.at }, contains, context.now) }
    } catch (error) {
      return error instanceof Refused ? { ok: false, why: error.why, detail: error.detail, ...(error.link ? { link: error.link } : {}) } : { ok: false, why: 'unknown' }
    }
  },
  next: (fact, pullRequest, now) => {
    if (!fact) return 0
    if ((fact.facet as DeployFacet | null)?.none) return Infinity
    const at = (pullRequest.facts.github?.facet as Partial<Signal> | undefined)?.mergedAt
    const old = !!at && now - Date.parse(at) > 3 * DAY
    if (!fact.ok) return old ? 30 * 60_000 : 60_000
    const states = ((fact.facet as DeployFacet | null)?.tracks ?? []).flatMap(track => Object.values(track.env).map(cell => cell.state))
    if (states.some(cellState => cellState === 'running' || cellState === 'queued')) return 30_000
    return states.length && states.every(cellState => cellState === 'done') ? Infinity : old ? 60 * 60_000 : 180_000
  },
}
