import type { Build } from './builds'
import type { Step, StepState } from './types'

const FORGOTTEN_MILLISECONDS = 30 * 60_000

export type Merged = {
  commit: string
  at: number
}

export type FindCarrying = (commits: string[]) => Promise<string[]>

const stepOf = (environment: string, state: StepState, build: Build): Step => {
  const at = build.finishedAt ?? build.startedAt ?? build.queuedAt
  return {
    environment,
    state,
    number: build.number,
    ...(build.url ? { url: build.url } : {}),
    ...(at === undefined ? {} : { at: new Date(at).toISOString() }),
  }
}

export const carryingBuilds = (builds: Build[], merged: Merged, carrying: string[]): Build[] =>
  builds.filter(build => {
    if (build.revisions.length === 0) return build.state === 'queued' && (build.queuedAt ?? 0) >= merged.at
    return build.revisions.some(revision => revision === merged.commit || carrying.includes(revision))
  })

export const commitsToCompare = (builds: Build[], merged: Merged): string[] => {
  const possible = builds.filter(build => (build.finishedAt ?? merged.at) >= merged.at)
  const commits = new Set(possible.flatMap(build => build.revisions))
  commits.delete(merged.commit)
  return [...commits]
}

export const stepFor = (
  environment: string,
  carrying: Build[],
  merged: Merged,
  now: number,
): Step => {
  const done = carrying.filter(build => build.state === 'finished' && build.status === 'passed').at(-1)
  if (done) return stepOf(environment, 'done', done)

  const newest = carrying[0]
  if (newest?.state === 'running') return stepOf(environment, 'running', newest)
  if (newest?.state === 'queued') return stepOf(environment, 'queued', newest)
  if (newest) return stepOf(environment, 'failed', newest)

  const isForgotten = now - merged.at > FORGOTTEN_MILLISECONDS
  return { environment, state: isForgotten ? 'waiting' : 'pending' }
}
