import type { Adapter, Ctx, PipelineEntry, PrRef, Result, Why } from '../adapter'
import type { Signal } from '../github/parse'
import { type StateReader, UNMAPPED } from '../../state/vendor-states'
import { type Build, type DeployFacet, deployFacet, type TrackBuilds } from './rule'

const TOKENS: Record<string, string> = {
  'teamcity.tooling.aws.cool.blue': 'TEAMCITY_TOKEN_WORKLOADS',
  'teamcity.coolblue.eu': 'TEAMCITY_TOKEN_LEGACY',
}

const DAY = 86_400_000
const STEPS_MS = 6 * 3_600_000

const tokenPage = (server: string) => `https://${server}/profile.html?item=accessTokens`

class Refused extends Error {
  constructor(readonly why: Why, readonly detail?: string, readonly link?: string) { super(detail ?? why) }
}

const merge = (pr: PrRef) => {
  const g = pr.facts.github?.facet as Partial<Signal> | undefined
  return g?.state === 'merged' && g.mergeCommit ? { sha: g.mergeCommit, at: g.mergedAt ? Date.parse(g.mergedAt) : NaN } : undefined
}

const TEAMCITY_DATE = /^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)([+-]\d\d)(\d\d)$/u

const tcDate = (text: unknown): number | undefined => {
  const m = typeof text === 'string' ? TEAMCITY_DATE.exec(text) : null
  return m ? Date.parse(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}${m[7]}:${m[8]}`) : undefined
}

type Raw = { id?: unknown; number?: unknown; state?: unknown; status?: unknown; webUrl?: unknown; queuedDate?: unknown; startDate?: unknown; finishDate?: unknown; revisions?: { revision?: { version?: string }[] } }

const toBuild = (b: Raw, read: StateReader): Build | null => {
  const state = read('teamcity', 'state', b.state)
  const status = read('teamcity', 'status', b.status)
  if (!state || state === UNMAPPED || (state === 'finished' && status === 'unknown')) return null
  return {
    id: String(b.id), number: String(b.number ?? b.id), state,
    ...(status ? { status } : {}),
    ...(b.revisions?.revision?.[0]?.version ? { revision: b.revisions.revision[0].version } : {}),
    ...(typeof b.webUrl === 'string' ? { url: b.webUrl } : {}),
    ...(tcDate(b.queuedDate) !== undefined ? { queuedAt: tcDate(b.queuedDate)! } : {}),
    ...(tcDate(b.startDate) !== undefined ? { startedAt: tcDate(b.startDate)! } : {}),
    ...(tcDate(b.finishDate) !== undefined ? { finishedAt: tcDate(b.finishDate)! } : {}),
  }
}

const get = (ctx: Ctx, server: string, token: string, path: string): Promise<unknown> => {
  const url = `https://${server}/app/rest/${path}`
  const hit = ctx.cache.get(url)
  if (hit) return hit
  const read = (async () => {
    const res = await ctx.host.fetch(url, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } })
      .catch(() => { throw new Refused('unreachable', `${server} did not answer`) })
    if (res.status === 401 || res.status === 403) throw new Refused('unauthorised', `${server} refused the token`, tokenPage(server))
    if (!res.ok) throw new Refused('unreachable', `${server} answered ${res.status}`)
    try { return JSON.parse(res.text) } catch { throw new Refused('unknown', `${server} sent something that is not JSON`) }
  })()
  ctx.cache.set(url, read)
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
  const ordered = kept.map((type, index) => ({ type, index, depth: depth(type.id) })).sort((a, b) => a.depth - b.depth || a.index - b.index)
  return Object.fromEntries(ordered.map(({ type }) => [type.name, type.id]))
}

type Steps = { ids: Record<string, string>; kinds: Record<string, string> }

export const stepKinds = (types: BuildType[], read: Ctx['read']): Record<string, string> =>
  Object.fromEntries(types.flatMap(type => {
    const kind = read('teamcity', 'type', type.type)
    return kind ? [[type.name, kind]] : []
  }))

const projectSteps = (ctx: Ctx, entry: PipelineEntry, token: string): Promise<Steps> => {
  const key = `steps:${entry.server}/${entry.project}`
  const kept = ctx.lasting?.get(key)
  if (kept && ctx.now - kept.at < STEPS_MS) return kept.value as Promise<Steps>
  const fields = 'buildType(id,name,type,snapshot-dependencies(snapshot-dependency(source-buildType(id))))'
  const value = get(ctx, entry.server, token, `projects/id:${entry.project}/buildTypes?fields=${fields}`)
    .then(found => {
      const types = (found as { buildType?: BuildType[] }).buildType ?? []
      return { ids: stepsOf(types), kinds: stepKinds(types, ctx.read) }
    })
  ctx.lasting?.set(key, { at: ctx.now, value })
  value.catch(() => ctx.lasting?.delete(key))
  return value
}

const configurations = async (ctx: Ctx, entry: PipelineEntry, token: string, repo: string): Promise<Steps> => {
  const steps = await projectSteps(ctx, entry, token)
  if (Object.keys(steps.ids).length) return steps
  if (entry.environments) return { ids: entry.environments, kinds: {} }
  throw new Refused('unmapped', `TeamCity lists no build configuration in ${entry.project}: fix the project for ${repo} in pipelines.json`)
}

const buildsOf = async (ctx: Ctx, entry: PipelineEntry, token: string, id: string): Promise<Build[]> => {
  const fields = 'build(id,number,state,status,webUrl,queuedDate,startDate,finishDate,revisions(revision(version)))'
  const queue = (await get(ctx, entry.server, token, `buildQueue?locator=buildType:(id:${id})&fields=${fields}`)) as { build?: Raw[] }
  const done = (await get(ctx, entry.server, token, `builds?locator=buildType:(id:${id}),running:any,canceled:any,count:30&fields=${fields}`)) as { build?: Raw[] }
  return [...(queue.build ?? []), ...(done.build ?? [])].flatMap(b => toBuild(b, ctx.read) ?? [])
}

const syncRepo = async (ctx: Ctx, repo: string) => {
  if (ctx.fetched.has(repo)) return
  ctx.fetched.add(repo)
  await ctx.host.run(['git', '-C', repo, 'fetch', '--quiet', 'origin']).catch(() => undefined)
}

export const teamcity: Adapter = {
  id: 'teamcity',
  applies: pr => merge(pr) !== undefined,
  read: async (pr, ctx): Promise<Result<DeployFacet>> => {
    const m = merge(pr)!
    const repo = (pr.repo ?? '').split('/').filter(Boolean).at(-1)
    const mapped = repo ? ctx.pipelines[repo] : undefined
    if (!repo || !mapped) return { ok: false, why: 'unmapped', detail: `no pipeline is mapped for ${repo ?? 'this repo'}: add it to ~/.forge/config/pipelines.json` }
    if ('none' in mapped) return { ok: true, facet: { tracks: [], none: true } }
    const entries = Array.isArray(mapped) ? mapped : [mapped]
    try {
      await syncRepo(ctx, pr.repo!)
      const contains = async (sha: string, revision: string) =>
        (await ctx.host.run(['git', '-C', pr.repo!, 'merge-base', '--is-ancestor', sha, revision]).catch(() => ({ exitCode: 1 }))).exitCode === 0
      const tracks: TrackBuilds[] = []
      for (const entry of entries) {
        const token = await ctx.host.token(entry.server)
        if (!token) throw new Refused('notoken', TOKENS[entry.server] ? `set ${TOKENS[entry.server]} to a read-only TeamCity token` : `forge has no token variable for ${entry.server}`, tokenPage(entry.server))
        const { ids, kinds } = await configurations(ctx, entry, token, repo)
        const envs: Record<string, Build[]> = {}
        for (const [env, id] of Object.entries(ids)) envs[env] = await buildsOf(ctx, entry, token, id)
        tracks.push({ ...(entry.track ? { name: entry.track } : {}), envs, kinds })
      }
      return { ok: true, facet: await deployFacet(tracks, { sha: m.sha, at: Number.isNaN(m.at) ? ctx.now : m.at }, contains, ctx.now) }
    } catch (error) {
      return error instanceof Refused ? { ok: false, why: error.why, detail: error.detail, ...(error.link ? { link: error.link } : {}) } : { ok: false, why: 'unknown' }
    }
  },
  next: (fact, pr, now) => {
    if (!fact) return 0
    if ((fact.facet as DeployFacet | null)?.none) return Infinity
    const at = (pr.facts.github?.facet as Partial<Signal> | undefined)?.mergedAt
    const old = !!at && now - Date.parse(at) > 3 * DAY
    if (!fact.ok) return old ? 30 * 60_000 : 60_000
    const states = ((fact.facet as DeployFacet | null)?.tracks ?? []).flatMap(t => Object.values(t.env).map(c => c.state))
    if (states.some(s => s === 'running' || s === 'queued')) return 30_000
    return states.length && states.every(s => s === 'done') ? Infinity : old ? 60 * 60_000 : 180_000
  },
}
