import { repositoryNameOf } from './deploy-address'

export type StepState = 'waiting' | 'queued' | 'pending' | 'running' | 'done' | 'failed'

export type Step = {
  environment: string
  state: StepState
  number?: string
  at?: string
  url?: string
  note?: string
}

export type DeployFacts = {
  track: string
  steps: Step[]
  commit: string
  repository: string
}

export type Deploy = {
  change?: string
  mergedAt?: string
  facts?: DeployFacts
  kinds?: Record<string, string>
  problem?: string
  readAt: number
}

const RUNNING_SECONDS = 30
const FAILED_READ_SECONDS = 60
const IDLE_SECONDS = 180
const OLD_FAILED_READ_SECONDS = 30 * 60
const OLD_IDLE_SECONDS = 60 * 60
const OLD_MILLISECONDS = 3 * 86_400_000

const isFinished = (facts: DeployFacts | undefined): boolean =>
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
      name: 'deploy-updated',
      address,
      data: {
        environment,
        state,
        ...(url ? { url } : {}),
        text: `Deploy ${repositoryNameOf(after.repository)}, ${environment}: ${state}`,
        show: ['activity', 'toast'],
      },
    }))
