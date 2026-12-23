import type { Settings } from '../settings'
import type { Lane, PlanRow, RunRecord } from './run'

export type Part = {
  pr: string
  subTask: string
  lane?: Lane
  row?: PlanRow
}

const AT_REVIEW: ReadonlySet<string> = new Set([
  'review', 'call', 'open', 'ci', 'passed', 'failed', 'changes', 'fixed', 'approved', 'merged',
])

const laneOf = (record: RunRecord, pullRequest: string): Lane | undefined => {
  const all = record.lanes.filter(lane => lane.pr === pullRequest)
  return all.find(lane => lane.state !== 'dropped') ?? all.at(-1)
}

export const partsOf = (record: RunRecord): Part[] => {
  const rows = record.plan?.prs ?? []
  const planned = rows.map(row => ({ pr: row.pr, subTask: row.subTask, row, lane: laneOf(record, row.pr) }))
  const extra = record.lanes
    .filter(lane => !rows.some(row => row.pr === lane.pr))
    .map(lane => ({ pr: lane.pr, subTask: lane.subTask, lane }))

  return [...planned, ...extra].filter(part => part.lane?.state !== 'dropped')
}

const humanize = (branch: string | undefined, key: string): string | undefined => {
  const slug = branch?.startsWith(`${key}-`) ? branch.slice(key.length + 1) : branch
  if (!slug) return undefined

  const words = slug.split('-').filter(Boolean).join(' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

export const nameOf = (part: Part, key: string): string =>
  part.row?.name ?? humanize(part.lane?.branch, key) ?? part.pr

export const stateOf = (part: Part, parts: Part[]): string => {
  const { lane, row } = part
  if (lane && lane.state !== 'pending') return lane.state

  const bases = lane
    ? (lane.dependsOn ?? []).map(id => parts.find(other => other.lane?.id === id))
    : (row?.dependsOn ?? []).map(pullRequest => parts.find(other => other.pr === pullRequest))
  const isWaiting = bases.some(base => !base?.lane || !AT_REVIEW.has(base.lane.state))

  return isWaiting ? 'waits' : 'queue'
}

export const subTasksOf = (record: RunRecord): string[] => {
  const fromParts = partsOf(record).map(part => part.subTask)
  const fromTasks = (record.plan?.tasks ?? []).map(task => task.key)
  return [...new Set([...fromParts, ...fromTasks])]
}

export const environmentsOf = (record: RunRecord, settings: Settings): string[] => {
  const planned = record.plan?.environments
  return planned?.length ? planned : settings.environments
}

export const isDoneByHand = (record: RunRecord, subTask: string, settings: Settings): boolean => {
  const task = record.plan?.tasks?.find(candidate => candidate.key === subTask)
  const doneStatuses = [...settings.doneStatuses, record.plan?.doneStatus]
  return !!task?.status && doneStatuses.includes(task.status)
}

export const isLive = (record: RunRecord, subTask: string, settings: Settings): boolean => {
  const hasParts = partsOf(record).some(part => part.subTask === subTask)
  if (!hasParts) return isDoneByHand(record, subTask, settings)

  const lastEnvironment = environmentsOf(record, settings).at(-1) ?? ''
  return record.deploy?.[subTask]?.[lastEnvironment] === 'done'
}

export const isEveryLive = (record: RunRecord, settings: Settings): boolean => {
  const subTasks = subTasksOf(record)
  return subTasks.length > 0 && subTasks.every(subTask => isLive(record, subTask, settings))
}
