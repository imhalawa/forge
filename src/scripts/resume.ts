import { existsSync } from 'node:fs'
import { homeDir } from './registry'
import { connect, runs } from '../server/store'
import { importJson } from '../server/store-import'

const FINAL_STATES: ReadonlySet<string> = new Set(['merged', 'dropped'])
const TICKET_KEY = /\b[A-Z][A-Z0-9]+-\d+\b/gu

export interface Lane {
  readonly id?: string
  readonly pr?: string
  readonly state?: string
  readonly branch?: unknown
  readonly repo?: unknown
  readonly worktree?: unknown
}

export interface PlanRow {
  readonly pr?: string
  readonly name?: string
  readonly repo?: unknown
}

export interface Registry {
  readonly plan?: { readonly prs?: readonly PlanRow[]; readonly parent?: { readonly title?: string } }
  readonly lanes?: readonly Lane[]
}

export interface RunEntry {
  readonly modified: number
  readonly registry: Registry
}

interface PlannedPr {
  readonly pr: string | undefined
  readonly lane: Lane | undefined
}

interface HookEvent {
  readonly cwd?: unknown
}

function isUnder(path: unknown, root: string): boolean {
  return typeof path === 'string' && (path === root || path.startsWith(`${root}/`))
}

function holds(path: unknown, place: string): boolean {
  return typeof path === 'string' && (isUnder(path, place) || isUnder(place, path))
}

function planRows(registry: Registry): readonly PlanRow[] {
  return registry.plan?.prs ?? []
}

function prsOf(registry: Registry): PlannedPr[] {
  const rows = planRows(registry)
  const lanes = registry.lanes ?? []
  const laneOf = (pullRequest: string | undefined): Lane | undefined => {
    const sharing = lanes.filter((lane) => lane.pr === pullRequest)
    return sharing.find((lane) => lane.state !== 'dropped') ?? sharing.at(-1)
  }
  const planned = rows.map((row) => ({ pr: row.pr, lane: laneOf(row.pr) }))
  const extra = lanes.filter((lane) => !rows.some((row) => row.pr === lane.pr)).map((lane) => ({ pr: lane.pr, lane }))
  return [...planned, ...extra]
}

function isActive(registry: Registry): boolean {
  const pullRequests = prsOf(registry)
  return pullRequests.length > 0 && pullRequests.some(({ lane }) => lane === undefined || !FINAL_STATES.has(lane.state ?? ''))
}

function touches(registry: Registry, place: string): boolean {
  const lanePaths = (registry.lanes ?? []).flatMap((lane) => [lane.repo, lane.worktree])
  const planPaths = planRows(registry).map((row) => row.repo)
  return [...lanePaths, ...planPaths].some((path) => holds(path, place))
}

function humanize(branch: unknown, parent: string): string | undefined {
  if (typeof branch !== 'string') {
    return undefined
  }
  const slug = branch.startsWith(`${parent}-`) ? branch.slice(parent.length + 1) : branch
  const words = slug.split('-').filter(Boolean).join(' ')
  return words === '' ? undefined : words.charAt(0).toUpperCase() + words.slice(1)
}

function nameOf(registry: Registry, key: string, lane: Lane): string | undefined {
  const row = planRows(registry).find((candidate) => candidate.pr === lane.pr)
  return row?.name || humanize(lane.branch, key) || lane.pr
}

function countByState(lanes: readonly Lane[]): string {
  const counts = new Map<string | undefined, number>()
  for (const lane of lanes) {
    counts.set(lane.state, (counts.get(lane.state) ?? 0) + 1)
  }
  return [...counts].map(([state, count]) => `${count} ${state}`).join(', ')
}

function pickKey(active: Record<string, RunEntry>, place: string, branch: string | undefined): string | undefined {
  const fromBranch = (branch?.match(TICKET_KEY) ?? []).find((key) => key in active)
  if (fromBranch) {
    return fromBranch
  }
  const here = Object.entries(active)
    .filter(([, entry]) => touches(entry.registry, place))
    .sort(([firstKey, first], [secondKey, second]) => second.modified - first.modified || (secondKey < firstKey ? -1 : secondKey > firstKey ? 1 : 0))
  return here[0]?.[0]
}

export function resumeLine(
  registries: Record<string, RunEntry>,
  place: string,
  branch: string | undefined,
): string | undefined {
  const active = Object.fromEntries(Object.entries(registries).filter(([, entry]) => isActive(entry.registry)))
  const key = pickKey(active, place, branch)
  const entry = key === undefined ? undefined : active[key]
  if (key === undefined || entry === undefined) {
    return undefined
  }
  const { registry } = entry
  const lanes = registry.lanes ?? []
  const label = (lane: Lane): string => `${lane.id} ${nameOf(registry, key, lane)} (${lane.state})`
  const own = branch ? lanes.find((lane) => lane.branch === branch) : undefined
  const mine = lanes.filter((lane) => holds(lane.repo, place) || holds(lane.worktree, place))
  const text = own
    ? `this session's lane ${label(own)}`
    : mine.length > 0
      ? mine.map(label).join(', ')
      : countByState(lanes)
  const others = Object.entries(active).filter(([otherKey, other]) => otherKey !== key && touches(other.registry, place)).length
  const title = registry.plan?.parent?.title
  const more = others > 0 ? `; ${others} other active run${others === 1 ? '' : 's'}` : ''
  return `forge: this session works on ${key}${title ? ` (${title})` : ''}: ${text}${more}. Run \`/forge ${key}\` to continue.`
}

function readRegistries(): Record<string, RunEntry> {
  const directory = homeDir()
  if (!existsSync(directory)) {
    return {}
  }
  try {
    const database = connect(directory)
    importJson(database, directory)
    return Object.fromEntries(
      runs(database).map((run) => [run.key, { modified: run.mtimeMs / 1000, registry: run.registry as Registry }]),
    )
  } catch {
    return {}
  }
}

function git(cwd: string, ...gitArguments: string[]): string | undefined {
  try {
    const result = Bun.spawnSync(['git', ...gitArguments], { cwd, stdout: 'pipe', stderr: 'pipe' })
    const output = result.stdout.toString().trim()
    return result.exitCode === 0 && output ? output : undefined
  } catch {
    return undefined
  }
}

export async function main(): Promise<void> {
  let hookEvent: HookEvent
  try {
    hookEvent = JSON.parse(await Bun.stdin.text()) as HookEvent
  } catch {
    return
  }
  const { cwd } = hookEvent
  if (typeof cwd !== 'string' || cwd === '') {
    return
  }
  const branch = git(cwd, 'rev-parse', '--abbrev-ref', 'HEAD')
  const place = git(cwd, 'rev-parse', '--show-toplevel') ?? cwd
  const line = resumeLine(readRegistries(), place, branch === 'HEAD' ? undefined : branch)
  if (line) {
    console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: line } }))
  }
}

if (import.meta.main) {
  await main()
}
