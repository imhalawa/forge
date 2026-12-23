import type { Asked } from '@imhalawa/forge-sdk'
import { fields, list, text } from '@imhalawa/forge-sdk/shapes'

import type { Deploy, Step, StepState } from '../domain/deploy'
import { placeOf, repositoryNameOf } from '../domain/deploy-address'
import type { Settings } from '../settings'
import { refreshDeploy, storedDeploy } from '../store/deploys'

const start = fields({
  label: text,
  request: text,
  address: text,
  input: fields({ environment: text }),
  confirm: text,
})
const look = { icon: text, tone: text, state: text, note: text }
const environment = fields({ label: text }, { ...look, url: text, actions: list(start) })

export const about = 'How a deploy looks in the tree, with a row for each environment.'
export const output = fields({ label: text }, { ...look, rows: list(environment) })

type Look = {
  icon: string
  tone: string
  word: string
}

const LOOKS: Record<StepState, Look> = {
  done: { icon: 'done', tone: 'good', word: 'passed' },
  running: { icon: 'progress', tone: 'active', word: 'running' },
  queued: { icon: 'queue', tone: 'neutral', word: 'queued' },
  failed: { icon: 'fail', tone: 'bad', word: 'failed' },
  waiting: { icon: 'you', tone: 'attention', word: 'waiting for you' },
  pending: { icon: 'pending', tone: 'neutral', word: 'not started' },
}

const WORST_FIRST: StepState[] = ['failed', 'running', 'queued', 'waiting']

const overallOf = (steps: Step[]): StepState => {
  if (steps.length > 0 && steps.every(step => step.state === 'done')) return 'done'
  const worst = WORST_FIRST.find(state => steps.some(step => step.state === state))
  return worst ?? 'pending'
}

const labelOf = (environment: string): string => {
  if (environment === 'testing') return 'Test'
  return environment.charAt(0).toUpperCase() + environment.slice(1)
}

const rowOf = (address: string, step: Step) => {
  const { icon, tone, word } = LOOKS[step.state]
  const start = {
    label: 'Start',
    request: 'start-deploy',
    address,
    input: { environment: step.environment },
    confirm: `Start the deploy to ${labelOf(step.environment)}?`,
  }
  return {
    label: labelOf(step.environment),
    icon,
    tone,
    state: word,
    ...(step.url ? { url: step.url } : {}),
    ...(step.number ? { note: `Build #${step.number}` } : {}),
    ...(step.state === 'waiting' ? { actions: [start] } : {}),
  }
}

export const nodeOf = (address: string, { facts, problem }: Deploy) => {
  const { repository, track } = placeOf(address)
  const steps = facts?.steps ?? []
  const { icon, tone, word } = LOOKS[overallOf(steps)]
  const waiting = steps.find(step => step.state === 'waiting')
  const suffix = track ? ` (${track})` : ''

  let note = waiting ? `No deploy has started in ${labelOf(waiting.environment)}: start it in TeamCity` : undefined
  if (problem) note = problem

  return {
    label: `Deploy ${repositoryNameOf(repository)}${suffix}`,
    icon: problem ? 'you' : icon,
    tone: problem ? 'attention' : tone,
    state: problem ? 'not read' : word,
    ...(note ? { note } : {}),
    rows: steps.map(step => rowOf(address, step)),
  }
}

export default async (asked: Asked<Settings>) => {
  const stored = await storedDeploy(asked, asked.address)
  const deploy = stored ?? (await refreshDeploy(asked, asked.address))
  return nodeOf(asked.address, deploy)
}
