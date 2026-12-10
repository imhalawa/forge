import type { Adapter, Ctx, PipelineEntry, PrRef, Result, Why } from '../adapter'
import type { Signal } from '../github/parse'
import { type Build, type DeployFacet, deployFacet, type TrackBuilds } from './rule'

// The variable that holds each server's read-only token, as the Hosting & Deployment page sets them up. The host reads
// them (register.tsx spells each name); this is only what an error says.
const TOKENS: Record<string, string> = {
  'teamcity.tooling.aws.cool.blue': 'TEAMCITY_TOKEN_WORKLOADS',
  'teamcity.coolblue.eu': 'TEAMCITY_TOKEN_LEGACY',
}

const ENVIRONMENTS = ['testing', 'acceptance', 'production']
const DAY = 86_400_000

// Where a person makes a read-only token on a TeamCity server.
const tokenPage = (server: string) => `https://${server}/profile.html?item=accessTokens`

class Refused extends Error {
  constructor(readonly why: Why, readonly detail?: string, readonly link?: string) { super(detail ?? why) }
}

const merge = (pr: PrRef) => {
  const g = pr.facts.github?.facet as Partial<Signal> | undefined
  return g?.state === 'MERGED' && g.mergeCommit ? { sha: g.mergeCommit, at: g.mergedAt ? Date.parse(g.mergedAt) : NaN } : undefined
}

// "20261201T101500+0000" is TeamCity's date.
const tcDate = (text: unknown): number | undefined => {
  const m = typeof text === 'string' ? /^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)([+-]\d\d)(\d\d)$/u.exec(text) : null
  return m ? Date.parse(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}${m[7]}:${m[8]}`) : undefined
}

type Raw = { id?: unknown; number?: unknown; state?: unknown; status?: unknown; webUrl?: unknown; queuedDate?: unknown; revisions?: { revision?: { version?: string }[] } }

const toBuild = (b: Raw): Build | null => {
  const state = b.state === 'queued' || b.state === 'running' || b.state === 'finished' ? b.state : null
  // A cancelled build finishes with status UNKNOWN and deployed nothing.
  if (!state || (state === 'finished' && b.status === 'UNKNOWN')) return null
  return {
    id: String(b.id), number: String(b.number ?? b.id), state,
    ...(typeof b.status === 'string' ? { status: b.status } : {}),
    ...(b.revisions?.revision?.[0]?.version ? { revision: b.revisions.revision[0].version } : {}),
    ...(typeof b.webUrl === 'string' ? { url: b.webUrl } : {}),
    ...(tcDate(b.queuedDate) !== undefined ? { queuedAt: tcDate(b.queuedDate)! } : {}),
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

// The build configuration of each environment: the map's own ids, else the ones whose names say the environment.
const configurations = async (ctx: Ctx, entry: PipelineEntry, token: string, repo: string): Promise<Record<string, string>> => {
  if (entry.environments) return entry.environments
  const found = (await get(ctx, entry.server, token, `projects/id:${entry.project}/buildTypes?fields=buildType(id,name)`)) as { buildType?: { id: string; name: string }[] }
  const types = found.buildType ?? []
  const out: Record<string, string> = {}
  for (const env of ENVIRONMENTS) {
    const hits = types.filter(t => t.name.toLowerCase().includes(env))
    if (hits.length > 1) throw new Refused('unmapped', `several build configurations of ${entry.project} name ${env} (${hits.map(h => h.id).join(', ')}): set environments for ${repo} in pipelines.json`)
    if (hits[0]) out[env] = hits[0].id
  }
  if (!Object.keys(out).length) throw new Refused('unmapped', `no build configuration of ${entry.project} names testing, acceptance or production: set environments for ${repo} in pipelines.json`)
  return out
}

const buildsOf = async (ctx: Ctx, entry: PipelineEntry, token: string, id: string): Promise<Build[]> => {
  const fields = 'build(id,number,state,status,webUrl,queuedDate,revisions(revision(version)))'
  const queue = (await get(ctx, entry.server, token, `buildQueue?locator=buildType:(id:${id})&fields=${fields}`)) as { build?: Raw[] }
  const done = (await get(ctx, entry.server, token, `builds?locator=buildType:(id:${id}),running:any,canceled:any,count:30&fields=${fields}`)) as { build?: Raw[] }
  return [...(queue.build ?? []), ...(done.build ?? [])].flatMap(b => toBuild(b) ?? [])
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
        const ids = await configurations(ctx, entry, token, repo)
        const envs: Record<string, Build[]> = {}
        for (const [env, id] of Object.entries(ids)) envs[env] = await buildsOf(ctx, entry, token, id)
        tracks.push({ ...(entry.track ? { name: entry.track } : {}), envs })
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
    if (at && now - Date.parse(at) > 3 * DAY) return Infinity
    if (!fact.ok) return 60_000
    const states = ((fact.facet as DeployFacet | null)?.tracks ?? []).flatMap(t => Object.values(t.env).map(c => c.state))
    if (states.some(s => s === 'running' || s === 'queued')) return 30_000
    return states.length && states.every(s => s === 'done') ? Infinity : 180_000
  },
}
