import type { Settings } from '../settings'
import { environmentsOf, isLive, type Part, partsOf, subTasksOf } from './part'
import type { RunRecord } from './run'

export type DeployStep = { environment: string; state: string }

export type PartDeploys = {
  isNotNeeded: boolean
  tracks: (DeployStep[] | undefined)[]
}

type Progress = Record<string, string>

const RUNNING: readonly string[] = ['running', 'queued']

const together = (states: string[]): string => {
  if (states.includes('failed')) return 'failed'
  if (states.includes('waiting')) return 'waiting'
  if (states.some(state => RUNNING.includes(state))) return 'running'
  return states.every(state => state === 'done') ? 'done' : 'pending'
}

const isMerged = (part: Part): boolean => part.lane?.state === 'merged'

const statesOf = (part: Part, deploys: PartDeploys | undefined, environment: string): string[] => {
  if (!isMerged(part) || !deploys) return ['pending']
  if (deploys.isNotNeeded) return ['done']

  const states = deploys.tracks.map(steps => steps?.find(step => step.environment === environment)?.state)
  return states.length > 0 ? states.map(state => state ?? 'pending') : ['pending']
}

const isUnread = (deploys: PartDeploys | undefined): boolean => !!deploys?.tracks.includes(undefined)

export const isFollowed = (record: RunRecord, subTask: string, settings: Settings): boolean => {
  const parts = partsOf(record).filter(part => part.subTask === subTask)
  const isFinished = parts.every(isMerged) && isLive(record, subTask, settings)
  return parts.some(isMerged) && !isFinished
}

export const deployProgress = (
  record: RunRecord,
  deploys: Map<string, PartDeploys>,
  settings: Settings,
): Record<string, Progress> => {
  const followed = subTasksOf(record).filter(subTask => isFollowed(record, subTask, settings))

  return Object.fromEntries(followed.flatMap(subTask => {
    const parts = partsOf(record).filter(part => part.subTask === subTask)
    if (parts.some(part => isUnread(deploys.get(part.pr)))) return []
    if (!parts.some(part => deploys.has(part.pr))) return []

    const progress = environmentsOf(record, settings).map(environment => {
      const states = parts.flatMap(part => statesOf(part, deploys.get(part.pr), environment))
      return [environment, together(states)]
    })
    return [[subTask, Object.fromEntries(progress) as Progress]]
  }))
}
