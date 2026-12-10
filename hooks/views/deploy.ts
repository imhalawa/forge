import type { Fact } from '../adapters/adapter'
import type { Cell, DeployFacet } from '../adapters/teamcity/rule'

// A PR's deploy state as the pane draws it: one chip per environment, and a line when something needs saying.
export type Chip = { env: string; label: string; state: 'done' | 'running' | 'failed' | 'waiting' | 'pending'; url?: string }

const label = (env: string) => (env === 'testing' ? 'Test' : env.charAt(0).toUpperCase() + env.slice(1))

const WHY: Record<string, string> = {
  unmapped: 'No pipeline is mapped for this repo: add it to pipelines.json',
  notoken: 'No TeamCity token is set: set TEAMCITY_TOKEN_WORKLOADS (or TEAMCITY_TOKEN_LEGACY) to a read-only one',
  unauthorised: 'TeamCity refused the token: replace it with a valid read-only one',
  unreachable: 'TeamCity did not answer',
  unknown: 'TeamCity answered something forge could not read',
}

// An environment across tracks: done only when every track is; else a failure, a run (a queued build counts), a wait.
const across = (cells: Cell[]): Chip['state'] => {
  const states = cells.map(c => c.state)
  if (states.every(s => s === 'done')) return 'done'
  for (const [out, hit] of [['failed', ['failed']], ['running', ['running', 'queued']], ['waiting', ['waiting']]] as const) {
    if (states.some(s => (hit as readonly string[]).includes(s))) return out
  }
  return 'pending'
}

export type Deploy = { chips: Chip[]; note?: string; action?: { label: string; url: string } }

export const deployOf = (fact: Fact | undefined): Deploy => {
  if (!fact) return { chips: [] }
  if (fact.ok && (fact.facet as DeployFacet | null)?.none) return { chips: [], note: 'No pipeline: forge has no deploy to follow for this repo' }
  const tracks = (fact.facet as DeployFacet | null)?.tracks ?? []
  const envs = [...new Set(tracks.flatMap(t => Object.keys(t.env)))]
  const chips: Chip[] = envs.map(env => {
    const cells = tracks.flatMap(t => (t.env[env] ? [t.env[env]!] : []))
    const url = cells.find(c => c.build?.url)?.build?.url
    return { env, label: label(env), state: across(cells), ...(url ? { url } : {}) }
  })
  const waiting = chips.find(c => c.state === 'waiting')
  const note = !fact.ok ? WHY[fact.why ?? 'unknown'] ?? WHY.unknown
    : waiting ? `No deploy has started in ${waiting.label}: start it in TeamCity` : undefined
  const action = !fact.ok && fact.link && (fact.why === 'notoken' || fact.why === 'unauthorised') ? { label: 'Create a token', url: fact.link } : undefined
  return { chips, ...(note ? { note } : {}), ...(action ? { action } : {}) }
}
