import { type PluginContext, toProblem } from '../../../packages/sdk/src'
import { placeOf } from './address'
import { carryingOf } from './carrying'
import { readDeploy } from './reading'
import type { ChangeFacts, Deploy, DeployFacts, Settings } from './types'

export const COLLECTION = 'deploys'

const RUNNING_SECONDS = 30
const FAILED_READ_SECONDS = 60
const IDLE_SECONDS = 180
const OLD_FAILED_READ_SECONDS = 30 * 60
const OLD_IDLE_SECONDS = 60 * 60
const OLD_MILLISECONDS = 3 * 86_400_000

export type Context = PluginContext<Settings>

export const isFinished = (facts: DeployFacts | undefined): boolean =>
  !!facts && facts.steps.length > 0 && facts.steps.every(step => step.state === 'done')

export const isDue = ({ facts, problem, mergedAt, readAt }: Deploy, now: number): boolean => {
  if (!problem && isFinished(facts)) return false

  const isOld = !!mergedAt && now - Date.parse(mergedAt) > OLD_MILLISECONDS
  const isBusy = facts?.steps.some(step => step.state === 'running' || step.state === 'queued')
  let seconds = isOld ? OLD_IDLE_SECONDS : IDLE_SECONDS
  if (problem) seconds = isOld ? OLD_FAILED_READ_SECONDS : FAILED_READ_SECONDS
  else if (isBusy) seconds = RUNNING_SECONDS

  return now - readAt >= seconds * 1000
}

export const changedEvents = (address: string, before: DeployFacts | undefined, after: DeployFacts) =>
  after.steps
    .filter(step => {
      const known = before?.steps.find(candidate => candidate.environment === step.environment)
      return known?.state !== step.state || known?.number !== step.number
    })
    .map(({ environment, state, url }) => ({
      name: 'deploy.changed@1',
      address,
      data: { environment, state, ...(url ? { url } : {}) },
    }))

const linkedChange = async ({ core }: Context, address: string): Promise<Partial<Deploy>> => {
  const [link] = await core.links({ to: address, names: ['deploy.runs'] })
  if (!link) return {}
  const facts = await core.request<ChangeFacts>('change.facts@1', { address: link.from }).catch(() => undefined)
  return { change: link.from, mergedAt: facts?.mergedAt }
}

export const storedDeploy = async ({ core }: Context, address: string): Promise<Deploy | undefined> => {
  const document = await core.get<Deploy>(COLLECTION, address)
  return document?.value
}

export const refresh = async (context: Context, address: string, given: Partial<Deploy> = {}): Promise<Deploy> => {
  const before = await storedDeploy(context, address)
  const known = before?.change ? before : await linkedChange(context, address)
  const change = given.change ?? known.change
  const mergedAt = given.mergedAt ?? known.mergedAt
  const base = { change, mergedAt, facts: before?.facts, kinds: before?.kinds, readAt: Date.now() }

  let deploy: Deploy
  try {
    const findCarrying = carryingOf(context.core, change)
    const place = placeOf(address)
    const { facts, kinds } = await readDeploy(context.settings, place, mergedAt, findCarrying, fetch)
    deploy = { ...base, facts, kinds }
  } catch (error) {
    const { message, detail } = toProblem(error)
    deploy = { ...base, problem: detail.fix ? `${message} ${detail.fix}` : message }
  }

  const events = deploy.problem ? [] : changedEvents(address, before?.facts, deploy.facts!)
  await context.core.commit({ writes: [{ collection: COLLECTION, key: address, value: deploy }], events })
  return deploy
}

export const currentDeploy = async (context: Context, address: string): Promise<Deploy> => {
  const stored = await storedDeploy(context, address)
  if (stored && !isDue(stored, Date.now())) return stored
  return refresh(context, address)
}
