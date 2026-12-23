import { partSteps, type Step } from './part-steps'
import { isDoneByHand, isEveryLive, isLive, partsOf, subTasksOf } from './parts'
import type { ChangeFacts, Part, Run, RunRecord, Settings } from './types'

const CLEANED_PARTS = ['worktrees', 'branches', 'closed']

const gapSteps = (record: RunRecord): Step[] =>
  Object.values(record.gaps ?? {})
    .filter(gap => gap.state === 'planning')
    .map(gap => ({ who: 'agent', skill: 'plan', about: `Plan the missing piece: ${gap.gap}` }))

const deploySteps = (record: RunRecord, parts: Part[], settings: Settings): Step[] =>
  subTasksOf(record).flatMap((subTask): Step[] => {
    const own = parts.filter(part => part.subTask === subTask)
    const isMerged = own.length > 0 && own.every(part => part.lane?.state === 'merged')
    if (!isMerged || isLive(record, subTask, settings)) return []

    const environments = Object.entries(record.deploy?.[subTask] ?? {})
    const failed = environments.find(([, state]) => state === 'failed')
    const waiting = environments.find(([, state]) => state === 'waiting')
    if (failed) return [{ who: 'agent', skill: 'deploy', about: `The deploy of ${subTask} to ${failed[0]} failed.` }]
    if (waiting) return [{ who: 'you', skill: 'deploy', about: `Start the deploy of ${subTask} to ${waiting[0]}.` }]
    return [{ who: 'forge', about: `Follow the deploy of ${subTask}.` }]
  })

const handTaskSteps = (record: RunRecord, parts: Part[], settings: Settings): Step[] => {
  if (parts.some(part => part.lane?.state !== 'merged')) return []

  return (record.plan?.tasks ?? [])
    .filter(task => !parts.some(part => part.subTask === task.key))
    .filter(task => !isDoneByHand(record, task.key, settings))
    .map(task => ({ who: 'you', about: `Is ${task.key} ${task.title ?? ''} done?` }))
}

const criterionSteps = (record: RunRecord, settings: Settings): Step[] => {
  const criteria = record.plan?.done ?? []
  if (isEveryLive(record, settings) && criteria.length === 0) {
    return [{ who: 'you', about: 'There are no acceptance criteria: plan them, or skip the check.' }]
  }

  return criteria.flatMap((criterion, index): Step[] => {
    const { subTask } = criterion
    const canCheck = subTask ? isLive(record, subTask, settings) : isEveryLive(record, settings)
    const result = record.verify?.[String(index)]
    if (!canCheck || result === 'passed') return []
    if (result === 'failed') return [{ who: 'you', about: `This did not hold: ${criterion.criterion}` }]
    if (criterion.by !== 'forge') return [{ who: 'you', about: `Check this: ${criterion.criterion}` }]
    return [{ who: 'agent', skill: 'verify', about: `Check this: ${criterion.criterion}` }]
  })
}

const isCleaned = (record: RunRecord): boolean =>
  subTasksOf(record).every(subTask => {
    const cleanup = record.cleanup?.[subTask] as Record<string, boolean> | undefined
    return !!cleanup && CLEANED_PARTS.every(part => cleanup[part])
  })

const closeSteps = (record: RunRecord, settings: Settings): Step[] => {
  if (!isEveryLive(record, settings)) return []
  if (!isCleaned(record)) return [{ who: 'agent', skill: 'cleanup', about: 'Clean up what the run left behind.' }]
  return [{ who: 'forge', about: 'The ticket is done.' }]
}

export const nextSteps = (run: Run, facts: Map<string, ChangeFacts>, settings: Settings): Step[] => {
  const { record } = run
  const parts = partsOf(record)
  if (subTasksOf(record).length === 0) return [{ who: 'agent', skill: 'plan', about: 'Plan the ticket.' }]

  const work = [
    ...gapSteps(record),
    ...partSteps(run, parts, facts),
    ...deploySteps(record, parts, settings),
    ...handTaskSteps(record, parts, settings),
  ]
  const checks = criterionSteps(record, settings)
  if (work.length + checks.length > 0) return [...work, ...checks]
  return closeSteps(record, settings)
}
