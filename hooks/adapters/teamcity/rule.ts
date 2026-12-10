// When has a deploy carried a merged PR? The rule forge:deploy followed by hand, in code.

export type Build = {
  id: string
  number: string
  state: 'queued' | 'running' | 'finished'
  status?: string               // SUCCESS | FAILURE | ERROR | UNKNOWN, once finished
  revision?: string             // the commit it builds; a queued build has none yet
  url?: string
  queuedAt?: number             // ms, for a queued build
}
export type Merge = { sha: string; at: number }   // the commit the PR became, and when (ms)
export type CellState = 'done' | 'running' | 'queued' | 'failed' | 'waiting' | 'pending'
export type Cell = { state: CellState; build?: { number: string; url?: string } }
export type DeployFacet = { tracks: { name?: string; env: Record<string, Cell> }[]; none?: true }
// Is `sha` the revision, or one of its ancestors?
export type Contains = (sha: string, revision: string) => Promise<boolean>

export const FORGOTTEN_MS = 30 * 60_000

const tag = (b: Build) => ({ number: b.number, url: b.url })

// Builds are newest first. A build carries the PR when its revision is the merge commit or descends from it; a queued
// build has no revision yet and will build the branch as it is when it starts, so one queued after the merge counts.
export const cellOf = async (builds: Build[], merge: Merge, contains: Contains, now: number): Promise<Cell> => {
  const carrying: Build[] = []
  for (const b of builds) {
    const carries = b.revision
      ? b.revision === merge.sha || await contains(merge.sha, b.revision)
      : b.state === 'queued' && (b.queuedAt ?? 0) >= merge.at
    if (carries) carrying.push(b)
  }
  // A success anywhere means the change is there; a later failure is about a later commit.
  const done = carrying.filter(b => b.state === 'finished' && b.status === 'SUCCESS').at(-1)
  if (done) return { state: 'done', build: tag(done) }
  const newest = carrying[0]
  if (newest?.state === 'running') return { state: 'running', build: tag(newest) }
  if (newest?.state === 'queued') return { state: 'queued', build: tag(newest) }
  if (newest) return { state: 'failed', build: tag(newest) }
  return { state: now - merge.at > FORGOTTEN_MS ? 'waiting' : 'pending' }
}

export type TrackBuilds = { name?: string; envs: Record<string, Build[]> }

export const deployFacet = async (tracks: TrackBuilds[], merge: Merge, contains: Contains, now: number): Promise<DeployFacet> => ({
  tracks: await Promise.all(tracks.map(async t => ({
    ...(t.name ? { name: t.name } : {}),
    env: Object.fromEntries(await Promise.all(Object.entries(t.envs).map(async ([env, builds]) =>
      [env, await cellOf(builds, merge, contains, now)] as const))),
  }))),
})
