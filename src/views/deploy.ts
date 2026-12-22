import type { Fact } from '../adapters/adapter'
import type { Cell, DeployFacet } from '../adapters/teamcity/rule'

export type Chip = { env: string; label: string; kind?: string; state: 'done' | 'running' | 'queued' | 'failed' | 'waiting' | 'pending'; url?: string; number?: string; at?: number }

const label = (env: string) => (env === 'testing' ? 'Test' : env.charAt(0).toUpperCase() + env.slice(1))

const WHY: Record<string, string> = {
  unmapped: 'No pipeline is mapped for this repo: add it to pipelines.json',
  notoken: 'Claude has no TeamCity token',
  unauthorised: 'TeamCity refused the token: replace it with a valid read-only one',
  unreachable: 'TeamCity did not answer',
  unknown: 'TeamCity answered something forge could not read',
}

const HELP: Record<string, string> = {
  notoken: 'Name its token variable under teamcityTokens in ~/.forge/config/settings.json, and set it under env in ~/.claude/settings.json',
}

const across = (cells: Cell[]): Chip['state'] => {
  const states = cells.map(cell => cell.state)
  if (states.every(cellState => cellState === 'done')) return 'done'
  for (const [out, hit] of [['failed', ['failed']], ['running', ['running']], ['queued', ['queued']], ['waiting', ['waiting']]] as const) {
    if (states.some(cellState => (hit as readonly string[]).includes(cellState))) return out
  }
  return 'pending'
}

export type Deploy = { chips: Chip[]; note?: string; help?: string; failed?: true; isUnmapped?: true; action?: { label: string; url: string } }

export const deployOf = (fact: Fact | undefined): Deploy => {
  if (!fact) return { chips: [] }
  if (fact.ok && (fact.facet as DeployFacet | null)?.none) return { chips: [], note: 'No pipeline: forge has no deploy to follow for this repo' }
  const tracks = fact.ok ? (fact.facet as DeployFacet | null)?.tracks ?? [] : []
  const envs = [...new Set(tracks.flatMap(track => Object.keys(track.env)))]
  const chips: Chip[] = envs.map(env => {
    const cells = tracks.flatMap(track => (track.env[env] ? [track.env[env]!] : []))
    const build = cells.find(cell => cell.build?.url)?.build ?? cells.find(cell => cell.build)?.build
    const at = Math.max(0, ...cells.map(cell => cell.build?.at ?? 0))
    const kind = tracks.map(track => track.kinds?.[env]).find(Boolean)
    return { env, label: label(env), ...(kind ? { kind } : {}), state: across(cells), ...(build?.url ? { url: build.url } : {}), ...(build?.number ? { number: build.number } : {}), ...(at ? { at } : {}) }
  })
  const waiting = chips.find(chip => chip.state === 'waiting')
  const note = !fact.ok ? WHY[fact.why ?? 'unknown'] ?? WHY.unknown
    : waiting ? `No deploy has started in ${waiting.label}: start it in TeamCity` : undefined
  const action = !fact.ok && fact.link && (fact.why === 'notoken' || fact.why === 'unauthorised') ? { label: 'Create a token', url: fact.link } : undefined
  const help = fact.ok ? undefined : HELP[fact.why ?? 'unknown']
  return { chips, ...(note ? { note } : {}), ...(help ? { help } : {}), ...(!fact.ok ? { failed: true as const } : {}), ...(!fact.ok && fact.why === 'unmapped' ? { isUnmapped: true as const } : {}), ...(action ? { action } : {}) }
}
