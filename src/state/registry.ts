import type { Lane, Registries, Registry, Signal } from '../../types'
import { isObject, isString } from './guards'

export const POLL_MS = 5000
export const NO_REGISTRIES: Registries = { files: {} }

export type Io = {
  home: () => Promise<string | undefined>
  cwd: () => Promise<string>
  process: { run: (argv: readonly string[]) => Promise<{ exitCode: number; stdout: string }> }
  fs: {
    list: (path: string) => Promise<{ name: string; kind: string }[]>
    stat: (path: string) => Promise<{ mtimeMs: number }>
    read: (path: string) => Promise<string>
  }
  session: { repo: () => Promise<{ root: string; remote: string | null } | null> }
}


export const parseRegistry = (text: string): Registry | undefined => {
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    return undefined
  }
  if (!isObject(value) || !Array.isArray(value.lanes)) return undefined
  const lanes = value.lanes.filter((lane): lane is Lane =>
    isObject(lane) && isString(lane.id) && isString(lane.pr) && isString(lane.subTask) && isString(lane.branch) && isString(lane.state))
  const plan = isObject(value.plan) && Array.isArray(value.plan.prs)
    ? {
      ...value.plan,
      prs: value.plan.prs.filter(report => isObject(report) && isString(report.pr) && isString(report.subTask)),
    } as Registry['plan']
    : undefined
  const record = <T>(value: unknown) => (isObject(value) ? value as T : undefined)
  return {
    parent: isString(value.parent) ? value.parent : null, plan, lanes,
    deploy: record<Registry['deploy']>(value.deploy), verify: record<Registry['verify']>(value.verify),
    cleanup: record<Registry['cleanup']>(value.cleanup), gaps: record<Registry['gaps']>(value.gaps),
    watchers: record<Registry['watchers']>(value.watchers),
  }
}

const git = async (io: Io, argumentList: string[]): Promise<string | undefined> => {
  const out = await io.process.run(['git', ...argumentList]).catch(() => undefined)
  return out && out.exitCode === 0 ? out.stdout.trim() || undefined : undefined
}

export const discover = async (io: Io): Promise<Omit<Registries, 'files'>> => {
  const home = await io.home().catch(() => undefined)
  const common = await git(io, ['rev-parse', '--path-format=absolute', '--git-common-dir'])
  const dirs = [home && `${home}/.forge`, home && `${home}/.claude/forge`, common && `${common}/forge`].filter((definition): definition is string => !!definition)
  const branch = common ? await git(io, ['branch', '--show-current']) : undefined
  const repo = common ? await io.session.repo().catch(() => null) : null
  const place = repo?.root ?? await io.cwd().catch(() => undefined)
  return { dirs, place, branch, remote: repo?.remote ?? null }
}

export const scan = async (io: Io, previous: Registries): Promise<Registries> => {
  if (!previous.dirs?.length) return previous
  const files: Registries['files'] = {}
  for (const dir of previous.dirs) {
    const entries = await io.fs.list(dir).catch(() => [])
    for (const entry of entries) {
      if (entry.kind !== 'file' || !entry.name.endsWith('.json')) continue
      const key = entry.name.slice(0, -'.json'.length)
      if (files[key]) continue
      const path = `${dir}/${entry.name}`
      const before = previous.files[key]
      const stat = await io.fs.stat(path).catch(() => undefined)
      if (!stat) continue
      if (before && before.path === path && before.mtimeMs === stat.mtimeMs) {
        files[key] = before
        continue
      }
      const registry = parseRegistry(await io.fs.read(path).catch(() => ''))
      if (registry) files[key] = { path, mtimeMs: stat.mtimeMs, registry }
      else if (before) files[key] = before
    }
  }
  return { ...previous, files }
}

export const scanStore = async (store: { runs: () => Promise<{ key: string; mtimeMs: number; registry: unknown; facts: NonNullable<Registries['files'][string]['facts']>; tests?: Registries['files'][string]['tests'] }[]> }, previous: Registries): Promise<Registries> => {
  const files: Registries['files'] = {}
  for (const run of await store.runs()) {
    const path = `db:${run.key}`
    const before = previous.files[run.key]
    if (before && before.path === path && before.mtimeMs === run.mtimeMs) {
      files[run.key] = before
      continue
    }
    const registry = parseRegistry(JSON.stringify(run.registry))
    if (registry) files[run.key] = { path, mtimeMs: run.mtimeMs, registry, facts: run.facts, tests: run.tests }
    else if (before) files[run.key] = before
  }
  return { ...previous, files, storeError: undefined }
}

export const signalsOf = (registries: Registries): Record<string, Signal> =>
  Object.fromEntries(Object.values(registries.files).flatMap(fill =>
    Object.entries(fill.facts ?? {}).flatMap(([url, by]) => (by.github?.facet ? [[url, by.github.facet as Signal] as const] : []))))

const same = (registries: Registries, registriesItem: Registries) =>
  registries.dirs?.join() === registriesItem.dirs?.join() && registries.place === registriesItem.place && registries.branch === registriesItem.branch && registries.remote === registriesItem.remote
  && Object.keys(registries.files).length === Object.keys(registriesItem.files).length
  && Object.entries(registries.files).every(([key, fill]) => registriesItem.files[key]?.mtimeMs === fill.mtimeMs)

export const changed = (registries: Registries, registriesItem: Registries) => !same(registries, registriesItem)

export const humanize = (branch: string | undefined, parent: string): string | undefined => {
  const slug = branch?.startsWith(`${parent}-`) ? branch.slice(parent.length + 1) : branch
  if (!slug) return undefined
  const words = slug.split('-').filter(Boolean).join(' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

export const nameOf = (registry: Registry, key: string, lane: Lane): string =>
  registry.plan?.prs.find(planRow => planRow.pr === lane.pr)?.name ?? humanize(lane.branch, key) ?? lane.pr

const ALERTS: Record<string, (name: string, count?: number | null) => string> = {
  review: name => `${name} is ready for your review.`,
  stopped: name => `${name} stopped: forge needs your answer.`,
  call: (name, count) => `${name}${count ? ` (#${count})` : ''} is ready to merge.`,
  merged: (name, count) => `${name}${count ? ` (#${count})` : ''} merged.`,
}

export const transitions = (before: Registries, after: Registries): { key: string; text: string }[] =>
  relevant(after).flatMap(([key, file]) => {
    const old = before.files[key]
    if (!old) return []
    const was = new Map(old.registry.lanes.map(lane => [lane.id, lane.state]))
    return file.registry.lanes.flatMap(lane => {
      const say = ALERTS[lane.state]
      return say && was.has(lane.id) && was.get(lane.id) !== lane.state
        ? [{ key, text: say(nameOf(file.registry, key, lane), lane.prNumber) }] : []
    })
  })

const FINAL = new Set(['merged', 'dropped'])
export const NEEDS_YOU = new Set(['review', 'stopped', 'call'])

export const prsOf = (registry: Registry): { pr: string; subTask: string; lane?: Lane }[] => {
  const rows = registry.plan?.prs ?? []
  const laneOf = (pullRequest: string) => {
    const all = registry.lanes.filter(lane => lane.pr === pullRequest)
    return all.find(lane => lane.state !== 'dropped') ?? all.at(-1)
  }
  const planned = rows.map(planRow => ({ pr: planRow.pr, subTask: planRow.subTask, lane: laneOf(planRow.pr) }))
  const extra = registry.lanes
    .filter(lane => !rows.some(planRow => planRow.pr === lane.pr))
    .map(laneItem => ({ pr: laneItem.pr, subTask: laneItem.subTask, lane: laneItem }))
  return [...planned, ...extra]
}

export const isActive = (registry: Registry): boolean => {
  const pullRequests = prsOf(registry)
  return pullRequests.length > 0 && pullRequests.some(pullRequest => !pullRequest.lane || !FINAL.has(pullRequest.lane.state))
}

const under = (path: string | undefined, root: string) => !!path && (path === root || path.startsWith(`${root}/`))

export const laneAt = (registries: Registries, folder: string): { key: string; pr: string } | undefined => {
  for (const [key, file] of Object.entries(registries.files)) {
    const lane = file.registry.lanes.find(candidate => !!candidate.worktree && !FINAL.has(candidate.state) && under(folder, candidate.worktree))
    if (lane?.pr) return { key, pr: lane.pr }
  }
  return undefined
}

export const touches = (path: string, registry: Registry, place?: string): boolean => {
  if (!place) return false
  if (path.includes('/.git/forge/')) return true
  const paths = [
    ...registry.lanes.flatMap(lane => [lane.repo, lane.worktree]),
    ...(registry.plan?.prs ?? []).map(planRow => planRow.repo),
  ].filter((pullRequest): pullRequest is string => !!pullRequest)
  return paths.some(pullRequest => under(pullRequest, place) || under(place, pullRequest))
}

export const relevant = (registries: Registries): [string, Registries['files'][string]][] =>
  Object.entries(registries.files).filter(([, fill]) => isActive(fill.registry) && touches(fill.path, fill.registry, registries.place))

const TICKET_KEY = /\b[A-Z][A-Z0-9]+-\d+\b/gu

export const keysIn = (text: string): string[] => [...new Set(text.match(TICKET_KEY) ?? [])]

export const namedRun = (registries: Registries, text: string): string | undefined => {
  const known = keysIn(text).filter(key => registries.files[key])
  return known.length === 1 ? known[0] : undefined
}

export const current = (registries: Registries, ticket?: string): { key: string; registry: Registry } | undefined => {
  const own = ticket ? registries.files[ticket] : undefined
  if (ticket && own) return { key: ticket, registry: own.registry }
  const fromBranch = registries.branch ? keysIn(registries.branch).find(key => registries.files[key]) : undefined
  if (fromBranch) return { key: fromBranch, registry: registries.files[fromBranch]!.registry }
  const [found] = relevant(registries)
    .sort(([, first], [, second]) => second.mtimeMs - first.mtimeMs)
  return found && { key: found[0], registry: found[1].registry }
}
