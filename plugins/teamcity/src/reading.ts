import { Problem } from '../../../packages/sdk/src'
import { type DeployPlace } from './address'
import { type Build, buildsOf } from './builds'
import { configurationsOf } from './configurations'
import { entriesOf, pipelinesOf } from './configured'
import { newerCommits } from './newer'
import { type Connection, connectionTo, type Fetch } from './rest'
import { type Merged, carryingBuilds, stepFor } from './rule'
import type { DeployFacts, PipelineEntry, Settings, Step } from './types'

export const repositoryNameOf = (repository: string): string => repository.split('/').at(-1)!

export const entryFor = (settings: Settings, { repository, server, track }: DeployPlace): PipelineEntry => {
  const name = repositoryNameOf(repository)
  const entries = entriesOf(pipelinesOf(settings)[name])
  const entry = entries.find(candidate => candidate.server === server && (candidate.track ?? '') === track)
  if (entry) return entry
  throw new Problem('unmapped', `No pipeline is mapped for ${name}.`, { fix: 'Add it to the pipelines setting' })
}

const stepIn = async (
  connection: Connection,
  environment: string,
  buildTypeId: string,
  settings: Settings,
  merged: Merged,
  now: number,
): Promise<Step> => {
  const builds: Build[] = await buildsOf(connection, buildTypeId, settings.states)
  const isOlderKnown = builds.some(build => build.revisions.some(revision => revision !== merged.commit))
  const newer = isOlderKnown ? await newerCommits(connection, buildTypeId, merged.commit) : new Set<string>()
  const carrying = carryingBuilds(builds, merged, newer)
  return stepFor(environment, carrying, merged, now)
}

export const readDeploy = async (
  settings: Settings,
  place: DeployPlace,
  mergedAt: string | undefined,
  fetch: Fetch,
) => {
  const now = Date.now()
  const entry = entryFor(settings, place)
  const connection = connectionTo(settings, entry.server, fetch)
  const { ids, kinds } = await configurationsOf(connection, entry, settings.states, now)
  const merged = { commit: place.commit, at: mergedAt ? Date.parse(mergedAt) : now }

  const steps: Step[] = []
  for (const [environment, buildTypeId] of Object.entries(ids)) {
    const step = await stepIn(connection, environment, buildTypeId, settings, merged, now)
    steps.push(step)
  }

  const facts: DeployFacts = {
    track: place.track,
    steps,
    commit: place.commit,
    repository: place.repository,
  }
  return { facts, kinds, ids, connection }
}
