export type Build = {
  id: string
  number: string
  state: string
  status?: string
  revision?: string
  url?: string
  queuedAt?: number
  startedAt?: number
  finishedAt?: number
}
export type Merge = { sha: string; at: number }
export type CellState = 'done' | 'running' | 'queued' | 'failed' | 'waiting' | 'pending'
export type Cell = { state: CellState; build?: { number: string; url?: string; at?: number } }
export type DeployFacet = { tracks: { name?: string; env: Record<string, Cell>; kinds?: Record<string, string> }[]; none?: true }
export type Contains = (sha: string, revision: string) => Promise<boolean>

export const FORGOTTEN_MS = 30 * 60_000

const tag = (b: Build) => {
  const at = b.finishedAt ?? b.startedAt ?? b.queuedAt
  return { number: b.number, url: b.url, ...(at !== undefined ? { at } : {}) }
}

export const cellOf = async (builds: Build[], merge: Merge, contains: Contains, now: number): Promise<Cell> => {
  const carrying: Build[] = []
  for (const b of builds) {
    const carries = b.revision
      ? b.revision === merge.sha || await contains(merge.sha, b.revision)
      : b.state === 'queued' && (b.queuedAt ?? 0) >= merge.at
    if (carries) carrying.push(b)
  }
  const done = carrying.filter(b => b.state === 'finished' && b.status === 'passed').at(-1)
  if (done) return { state: 'done', build: tag(done) }
  const newest = carrying[0]
  if (newest?.state === 'running') return { state: 'running', build: tag(newest) }
  if (newest?.state === 'queued') return { state: 'queued', build: tag(newest) }
  if (newest) return { state: 'failed', build: tag(newest) }
  return { state: now - merge.at > FORGOTTEN_MS ? 'waiting' : 'pending' }
}

export type TrackBuilds = { name?: string; envs: Record<string, Build[]>; kinds?: Record<string, string> }

export const deployFacet = async (tracks: TrackBuilds[], merge: Merge, contains: Contains, now: number): Promise<DeployFacet> => ({
  tracks: await Promise.all(tracks.map(async t => ({
    ...(t.name ? { name: t.name } : {}),
    env: Object.fromEntries(await Promise.all(Object.entries(t.envs).map(async ([env, builds]) =>
      [env, await cellOf(builds, merge, contains, now)] as const))),
    ...(t.kinds && Object.keys(t.kinds).length ? { kinds: t.kinds } : {}),
  }))),
})
