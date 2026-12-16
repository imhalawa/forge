import type { Lane, Registries, Registry, Signal } from '../../types'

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

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null
const isStr = (v: unknown): v is string => typeof v === 'string'

export const parseRegistry = (text: string): Registry | undefined => {
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    return undefined
  }
  if (!isObj(value) || !Array.isArray(value.lanes)) return undefined
  const lanes = value.lanes.filter((l): l is Lane =>
    isObj(l) && isStr(l.id) && isStr(l.pr) && isStr(l.subTask) && isStr(l.branch) && isStr(l.state))
  const plan = isObj(value.plan) && Array.isArray(value.plan.prs)
    ? {
      ...value.plan,
      prs: value.plan.prs.filter(r => isObj(r) && isStr(r.pr) && isStr(r.subTask)),
    } as Registry['plan']
    : undefined
  const record = <T>(v: unknown) => (isObj(v) ? v as T : undefined)
  return {
    parent: isStr(value.parent) ? value.parent : null, plan, lanes,
    deploy: record<Registry['deploy']>(value.deploy), verify: record<Registry['verify']>(value.verify),
    cleanup: record<Registry['cleanup']>(value.cleanup), gaps: record<Registry['gaps']>(value.gaps),
    watchers: record<Registry['watchers']>(value.watchers),
  }
}

const git = async (io: Io, args: string[]): Promise<string | undefined> => {
  const out = await io.process.run(['git', ...args]).catch(() => undefined)
  return out && out.exitCode === 0 ? out.stdout.trim() || undefined : undefined
}

export const discover = async (io: Io): Promise<Omit<Registries, 'files'>> => {
  const home = await io.home().catch(() => undefined)
  const common = await git(io, ['rev-parse', '--path-format=absolute', '--git-common-dir'])
  const dirs = [home && `${home}/.forge`, home && `${home}/.claude/forge`, common && `${common}/forge`].filter((d): d is string => !!d)
  const branch = common ? await git(io, ['branch', '--show-current']) : undefined
  const repo = common ? await io.session.repo().catch(() => null) : null
  const place = repo?.root ?? await io.cwd().catch(() => undefined)
  return { dirs, place, branch, remote: repo?.remote ?? null }
}

export const scan = async (io: Io, prev: Registries): Promise<Registries> => {
  if (!prev.dirs?.length) return prev
  const files: Registries['files'] = {}
  for (const dir of prev.dirs) {
    const entries = await io.fs.list(dir).catch(() => [])
    for (const entry of entries) {
      if (entry.kind !== 'file' || !entry.name.endsWith('.json')) continue
      const key = entry.name.slice(0, -'.json'.length)
      if (files[key]) continue
      const path = `${dir}/${entry.name}`
      const before = prev.files[key]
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
  return { ...prev, files }
}

export const scanStore = async (store: { runs: () => Promise<{ key: string; mtimeMs: number; registry: unknown; facts: NonNullable<Registries['files'][string]['facts']>; tests?: Registries['files'][string]['tests'] }[]> }, prev: Registries): Promise<Registries> => {
  const files: Registries['files'] = {}
  for (const run of await store.runs()) {
    const path = `db:${run.key}`
    const before = prev.files[run.key]
    if (before && before.path === path && before.mtimeMs === run.mtimeMs) {
      files[run.key] = before
      continue
    }
    const registry = parseRegistry(JSON.stringify(run.registry))
    if (registry) files[run.key] = { path, mtimeMs: run.mtimeMs, registry, facts: run.facts, tests: run.tests }
    else if (before) files[run.key] = before
  }
  return { ...prev, files, storeError: undefined }
}

export const signalsOf = (regs: Registries): Record<string, Signal> =>
  Object.fromEntries(Object.values(regs.files).flatMap(f =>
    Object.entries(f.facts ?? {}).flatMap(([url, by]) => (by.github?.facet ? [[url, by.github.facet as Signal] as const] : []))))

const same = (a: Registries, b: Registries) =>
  a.dirs?.join() === b.dirs?.join() && a.place === b.place && a.branch === b.branch && a.remote === b.remote
  && Object.keys(a.files).length === Object.keys(b.files).length
  && Object.entries(a.files).every(([k, f]) => b.files[k]?.mtimeMs === f.mtimeMs)

export const changed = (a: Registries, b: Registries) => !same(a, b)

export const humanize = (branch: string | undefined, parent: string): string | undefined => {
  const slug = branch?.startsWith(`${parent}-`) ? branch.slice(parent.length + 1) : branch
  if (!slug) return undefined
  const words = slug.split('-').filter(Boolean).join(' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

export const nameOf = (registry: Registry, key: string, lane: Lane): string =>
  registry.plan?.prs.find(r => r.pr === lane.pr)?.name ?? humanize(lane.branch, key) ?? lane.pr

const ALERTS: Record<string, (name: string, n?: number | null) => string> = {
  review: name => `${name} is ready for your review.`,
  stopped: name => `${name} stopped: forge needs your answer.`,
  call: (name, n) => `${name}${n ? ` (#${n})` : ''} is ready to merge.`,
  merged: (name, n) => `${name}${n ? ` (#${n})` : ''} merged.`,
}

export const transitions = (before: Registries, after: Registries): { key: string; text: string }[] =>
  relevant(after).flatMap(([key, file]) => {
    const old = before.files[key]
    if (!old) return []
    const was = new Map(old.registry.lanes.map(l => [l.id, l.state]))
    return file.registry.lanes.flatMap(l => {
      const say = ALERTS[l.state]
      return say && was.has(l.id) && was.get(l.id) !== l.state
        ? [{ key, text: say(nameOf(file.registry, key, l), l.prNumber) }] : []
    })
  })

const FINAL = new Set(['merged', 'dropped'])
export const NEEDS_YOU = new Set(['review', 'stopped', 'call'])

export const prsOf = (registry: Registry): { pr: string; subTask: string; lane?: Lane }[] => {
  const rows = registry.plan?.prs ?? []
  const laneOf = (pr: string) => {
    const all = registry.lanes.filter(l => l.pr === pr)
    return all.find(l => l.state !== 'dropped') ?? all.at(-1)
  }
  const planned = rows.map(r => ({ pr: r.pr, subTask: r.subTask, lane: laneOf(r.pr) }))
  const extra = registry.lanes
    .filter(l => !rows.some(r => r.pr === l.pr))
    .map(l => ({ pr: l.pr, subTask: l.subTask, lane: l }))
  return [...planned, ...extra]
}

export const isActive = (registry: Registry): boolean => {
  const prs = prsOf(registry)
  return prs.length > 0 && prs.some(p => !p.lane || !FINAL.has(p.lane.state))
}

const under = (path: string | undefined, root: string) => !!path && (path === root || path.startsWith(`${root}/`))

export const laneAt = (regs: Registries, folder: string): { key: string; pr: string } | undefined => {
  for (const [key, file] of Object.entries(regs.files)) {
    const lane = file.registry.lanes.find(candidate => !!candidate.worktree && !FINAL.has(candidate.state) && under(folder, candidate.worktree))
    if (lane?.pr) return { key, pr: lane.pr }
  }
  return undefined
}

export const touches = (path: string, registry: Registry, place?: string): boolean => {
  if (!place) return false
  if (path.includes('/.git/forge/')) return true
  const paths = [
    ...registry.lanes.flatMap(l => [l.repo, l.worktree]),
    ...(registry.plan?.prs ?? []).map(r => r.repo),
  ].filter((p): p is string => !!p)
  return paths.some(p => under(p, place) || under(place, p))
}

export const relevant = (regs: Registries): [string, Registries['files'][string]][] =>
  Object.entries(regs.files).filter(([, f]) => isActive(f.registry) && touches(f.path, f.registry, regs.place))

const TICKET_KEY = /\b[A-Z][A-Z0-9]+-\d+\b/gu

export const keysIn = (text: string): string[] => [...new Set(text.match(TICKET_KEY) ?? [])]

export const namedRun = (regs: Registries, text: string): string | undefined => {
  const known = keysIn(text).filter(k => regs.files[k])
  return known.length === 1 ? known[0] : undefined
}

export const current = (regs: Registries, ticket?: string): { key: string; registry: Registry } | undefined => {
  const own = ticket ? regs.files[ticket] : undefined
  if (ticket && own) return { key: ticket, registry: own.registry }
  const fromBranch = regs.branch ? keysIn(regs.branch).find(k => regs.files[k]) : undefined
  if (fromBranch) return { key: fromBranch, registry: regs.files[fromBranch]!.registry }
  const [found] = relevant(regs)
    .sort(([, a], [, b]) => b.mtimeMs - a.mtimeMs)
  return found && { key: found[0], registry: found[1].registry }
}
