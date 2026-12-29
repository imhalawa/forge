import type { Settings } from '../settings'
import type { ChangeFacts } from './change'
import { isDoneByHand, isEveryLive, isLive, type Part, partsOf, subTasksOf } from './part'
import { type NextAction, partActions } from './part-actions'
import type { Run, RunRecord } from './run'

const CLEANED_PARTS = ['worktrees', 'branches', 'closed']

const gapActions = (record: RunRecord): NextAction[] =>
  Object.values(record.gaps ?? {})
    .filter(gap => gap.state === 'planning')
    .map(gap => ({ who: 'agent', skill: 'plan', about: `Plan the missing part: ${gap.gap}` }))

const deployActions = (record: RunRecord, parts: Part[], settings: Settings): NextAction[] =>
  subTasksOf(record).flatMap((subTask): NextAction[] => {
    const own = parts.filter(part => part.subTask === subTask)
    const isMerged = own.length > 0 && own.every(part => part.lane?.state === 'merged')
    if (!isMerged || isLive(record, subTask, settings)) return []

    const environments = Object.entries(record.deploy?.[subTask] ?? {})
    const failed = environments.find(([, state]) => state === 'failed')
    const waiting = environments.find(([, state]) => state === 'waiting')
    if (failed) {
      const about = `The deploy of ${subTask} to ${failed[0]} failed: find out why.`
      return [{ who: 'agent', skill: 'ship', about }]
    }
    if (waiting) return [{ who: 'you', about: `Start the deploy of ${subTask} to ${waiting[0]}.` }]
    return [{ who: 'forge', about: `Waiting for the deploy of ${subTask} to finish.` }]
  })

const handTaskActions = (record: RunRecord, parts: Part[], settings: Settings): NextAction[] => {
  if (parts.some(part => part.lane?.state !== 'merged')) return []

  return (record.plan?.tasks ?? [])
    .filter(task => !parts.some(part => part.subTask === task.key))
    .filter(task => !isDoneByHand(record, task.key, settings))
    .map(task => ({ who: 'you', about: `Is ${task.key} ${task.title ?? ''} done?` }))
}

const criterionActions = (record: RunRecord, settings: Settings): NextAction[] => {
  const criteria = record.plan?.done ?? []
  if (isEveryLive(record, settings) && criteria.length === 0) {
    return [{ who: 'you', about: 'There are no acceptance criteria. Add them to the plan, or skip the check.' }]
  }

  return criteria.flatMap((criterion, index): NextAction[] => {
    const { subTask } = criterion
    const canCheck = subTask ? isLive(record, subTask, settings) : isEveryLive(record, settings)
    const result = record.verify?.[String(index)]
    if (!canCheck || result === 'passed') return []
    if (result === 'failed') return [{ who: 'you', about: `Criterion failed: ${criterion.criterion}` }]
    if (criterion.by !== 'forge') return [{ who: 'you', about: `Check this: ${criterion.criterion}` }]
    return [{ who: 'agent', skill: 'verify', about: `Check this: ${criterion.criterion}` }]
  })
}

const isCleaned = (record: RunRecord): boolean =>
  subTasksOf(record).every(subTask => {
    const cleanup = record.cleanup?.[subTask] as Record<string, boolean> | undefined
    return !!cleanup && CLEANED_PARTS.every(part => cleanup[part])
  })

const closeActions = (record: RunRecord, settings: Settings): NextAction[] => {
  if (!isEveryLive(record, settings)) return []
  if (!isCleaned(record)) return [{ who: 'agent', skill: 'cleanup', about: 'Clean up the worktrees and branches of '
    + 'this delivery.' }]
  return [{ who: 'forge', about: 'The ticket is done.' }]
}

export const nextActions = (
  run: Run,
  facts: Map<string, ChangeFacts>,
  settings: Settings,
  goneBuilds = new Set<string>(),
): NextAction[] => {
  const { record } = run
  const parts = partsOf(record)
  if (subTasksOf(record).length === 0) return [{ who: 'agent', skill: 'plan', about: 'Plan the ticket.' }]

  const work = [
    ...gapActions(record),
    ...partActions(run, parts, facts, settings, goneBuilds),
    ...deployActions(record, parts, settings),
    ...handTaskActions(record, parts, settings),
  ]
  const checks = criterionActions(record, settings)
  if (work.length + checks.length > 0) return [...work, ...checks]
  return closeActions(record, settings)
}
