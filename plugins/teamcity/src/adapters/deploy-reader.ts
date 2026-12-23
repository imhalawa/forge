import { Problem } from '@imhalawa/forge-sdk'

import { carryingBuilds, commitsToCompare, type FindCarrying, stepFor } from '../domain/carrying-builds'
import type { DeployFacts, Step } from '../domain/deploy'
import { type DeployPlace, repositoryNameOf } from '../domain/deploy-address'
import { entriesOf, type PipelineEntry } from '../domain/pipeline'
import type { Settings } from '../settings'
import { configurationsOf } from './build-configurations'
import { buildsOf } from './build-reader'
import { pipelinesOf } from './old-settings'
import { connectionTo, type Fetch } from './teamcity-rest'

const entryFor = (settings: Settings, { repository, server, track }: DeployPlace): PipelineEntry => {
  const name = repositoryNameOf(repository)
  const entries = entriesOf(pipelinesOf(settings)[name])
  const entry = entries.find(candidate => candidate.server === server && (candidate.track ?? '') === track)
  if (entry) return entry
  throw new Problem('unmapped', `No pipeline is mapped for ${name}.`, { fix: 'Add it to the pipelines setting' })
}

export const readDeploy = async (
  settings: Settings,
  place: DeployPlace,
  mergedAt: string | undefined,
  findCarrying: FindCarrying,
  fetch: Fetch,
) => {
  const now = Date.now()
  const entry = entryFor(settings, place)
  const connection = connectionTo(settings, entry.server, fetch)
  const { ids, kinds } = await configurationsOf(connection, entry, settings.states, now)
  const merged = { commit: place.commit, at: mergedAt ? Date.parse(mergedAt) : now }

  const environments = Object.entries(ids)
  const buildsPerStep = await Promise.all(
    environments.map(([, buildTypeId]) => buildsOf(connection, buildTypeId, settings.states)),
  )
  const compared = commitsToCompare(buildsPerStep.flat(), merged)
  const carrying = compared.length > 0 ? await findCarrying(compared) : []

  const steps: Step[] = environments.map(([environment], index) => {
    const builds = carryingBuilds(buildsPerStep[index] ?? [], merged, carrying)
    return stepFor(environment, builds, merged, now)
  })

  const facts: DeployFacts = {
    track: place.track,
    steps,
    commit: place.commit,
    repository: place.repository,
  }
  return { facts, kinds, ids, connection }
}
