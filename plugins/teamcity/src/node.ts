import { placeOf } from './address'
import { repositoryNameOf } from './reading'
import type { Deploy, Step, StepState } from './types'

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

export const labelOf = (environment: string): string => {
  if (environment === 'testing') return 'Test'
  return environment.charAt(0).toUpperCase() + environment.slice(1)
}

const rowOf = (address: string, step: Step) => {
  const { icon, tone, word } = LOOKS[step.state]
  const start = {
    label: 'Start',
    contract: 'deploy.start@1',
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
