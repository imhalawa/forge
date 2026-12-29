import { type Asked, Problem } from '@imhalawa/forge-sdk'
import { fields, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { findCarryingThrough } from '../adapters/carrying-commits'
import { readDeploy } from '../adapters/deploy-reader'
import { type Fetch, post } from '../adapters/teamcity-rest'
import type { FindCarrying } from '../domain/carrying-builds'
import { placeOf } from '../domain/deploy-address'
import { state } from '../domain/shapes'
import type { Settings } from '../settings'
import { refreshDeploy, storedDeploy } from '../store/deploys'

export const about = 'Starts the deploy to one environment. Later environments are not started.'
export const input = fields({ environment: text })
export const output = fields({ state }, { url: text, number: text })

type Input = ValueOf<typeof input>

type Queued = { number?: string; webUrl?: string }

const starting = new Set<string>()

const queue = async (
  settings: Settings,
  address: string,
  environment: string,
  mergedAt: string | undefined,
  findCarrying: FindCarrying,
  fetch: Fetch,
) => {
  const { facts, ids, connection } = await readDeploy(settings, placeOf(address), mergedAt, findCarrying, fetch)
  const position = facts.steps.findIndex(step => step.environment === environment)
  const step = facts.steps[position]
  if (!step) throw new Problem('refused', `There is no environment called ${environment}.`)
  if (step.state !== 'waiting') {
    throw new Problem('refused', `Cannot start ${environment}: it is ${step.state}. Only a waiting environment can `
      + 'be started.')
  }

  const unfinished = facts.steps.slice(0, position).find(earlier => earlier.state !== 'done')
  if (unfinished) {
    throw new Problem('refused', `Cannot start ${environment} until the deploy to ${unfinished.environment} succeeds.`)
  }

  const body = { buildType: { id: ids[environment] } }
  const queued = await post<Queued>(connection, 'buildQueue', body)
  return {
    state: 'queued' as const,
    ...(queued.webUrl ? { url: queued.webUrl } : {}),
    ...(queued.number ? { number: queued.number } : {}),
  }
}

export const startWaitingDeploy = async (
  settings: Settings,
  address: string,
  environment: string,
  mergedAt: string | undefined,
  findCarrying: FindCarrying,
  fetch: Fetch,
) => {
  const key = `${address} ${environment}`
  if (starting.has(key)) throw new Problem('refused', `${environment} is already being started.`)

  starting.add(key)
  try {
    return await queue(settings, address, environment, mergedAt, findCarrying, fetch)
  } finally {
    starting.delete(key)
  }
}

export default async (asked: Asked<Settings, Input>) => {
  const { core, address, input, settings } = asked
  const stored = await storedDeploy(asked, address)
  const findCarrying = findCarryingThrough(core, stored?.change)
  const started = await startWaitingDeploy(
    settings,
    address,
    input.environment,
    stored?.mergedAt,
    findCarrying,
    fetch,
  )
  await refreshDeploy(asked, address)
  return started
}
