import { Problem } from '../../../packages/sdk/src'
import { placeOf } from './address'
import { type Fetch, post } from './rest'
import { readDeploy } from './reading'
import type { FindCarrying } from './rule'
import type { Settings } from './types'

const starting = new Set<string>()

type Queued = { number?: string; webUrl?: string }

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
    throw new Problem('refused', `${environment} is ${step.state}, only a waiting environment can be started.`)
  }

  const unfinished = facts.steps.slice(0, position).find(earlier => earlier.state !== 'done')
  if (unfinished) {
    throw new Problem('refused', `${unfinished.environment} is not done yet, so ${environment} cannot start.`)
  }

  const body = { buildType: { id: ids[environment] } }
  const queued = await post<Queued>(connection, 'buildQueue', body)
  return {
    state: 'queued' as const,
    ...(queued.webUrl ? { url: queued.webUrl } : {}),
    ...(queued.number ? { number: queued.number } : {}),
  }
}

export const startDeploy = async (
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
