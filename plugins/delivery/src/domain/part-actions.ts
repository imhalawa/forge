import { partAddress } from './addresses'
import type { ChangeFacts } from './change'
import { nameOf, type Part, stateOf } from './part'
import { answeredParts } from './question'
import type { Run } from './run'
import { freeSlots, type Registry } from './run-commands/lanes'

export type NextAction = {
  who: 'forge' | 'agent' | 'you'
  about: string
  part?: string
  skill?: string
}

const BEING_BUILT = 'building'
const JUDGED: readonly string[] = ['failed', 'changes']
const FOLLOWED: readonly string[] = ['open', 'ci', 'passed', 'approved', 'fixed', 'rebased']

const isReadyToMerge = (state: string, facts: ChangeFacts | undefined): boolean => {
  if (state === 'call') return true
  return facts?.mergeable === true && !facts.missing?.length
}

const holdOf = ({ row }: Part, { record }: Run): string | undefined => {
  if (row?.hold) return row.hold

  const after = row?.mergeAfter
  if (!after) return undefined

  const base = record.plan?.prs.find(other => other.pr === after.pr)
  const isDeployed = record.deploy?.[base?.subTask ?? '']?.[after.deployedTo] === 'done'
  return isDeployed ? undefined : `it merges after ${base?.name ?? after.pr} is in ${after.deployedTo}`
}

const startAction = (name: string, state: string, hasSlot: boolean): NextAction | undefined => {
  if (state !== 'queue') return undefined
  if (!hasSlot) return { who: 'forge', about: `${name} waits until another change leaves room to build.` }
  return { who: 'forge', about: `Start building ${name}.` }
}

const actionFor = (part: Part, run: Run, state: string, facts: ChangeFacts | undefined): NextAction | undefined => {
  const name = nameOf(part, run.key)
  if (state === 'merged') return undefined
  if (facts?.state === 'merged' || facts?.state === 'closed') {
    return { who: 'agent', skill: 'ship', about: `${name} was ${facts.state} outside Forge: record it.` }
  }
  if (answeredParts(run).has(part.pr)) {
    const skill = part.lane?.prUrl ? 'ship' : 'implement'
    return { who: 'agent', skill, about: `Act on your answer for ${name}.` }
  }
  if (state === 'stopped') {
    const why = part.lane?.finding?.summary ?? 'it needs your answer.'
    return { who: 'you', about: `${name} stopped: ${why}` }
  }
  if (isReadyToMerge(state, facts)) {
    const hold = holdOf(part, run)
    if (hold) return { who: 'forge', about: `${name} is held: ${hold}` }
    return { who: 'you', skill: 'ship', about: `${name} meets every merge rule: decide whether to merge it.` }
  }
  if (state === 'review') return { who: 'you', skill: 'ship', about: `${name} waits for your review.` }

  const hasFailed = JUDGED.includes(state) || facts?.checks?.some(check => check.state === 'failed')
  if (hasFailed) {
    return { who: 'agent', skill: 'ship', about: `Judge the failed checks or review comments on ${name}.` }
  }
  if (FOLLOWED.includes(state)) return { who: 'forge', about: `Follow the checks and reviews of ${name}.` }
  if (state === BEING_BUILT) return { who: 'forge', about: `${name} is being built.` }
  return undefined
}

export const partActions = (run: Run, parts: Part[], facts: Map<string, ChangeFacts>): NextAction[] => {
  const registry = { ...run.record, maxLanes: run.record.maxLanes ?? 4 } as unknown as Registry
  let slots = freeSlots(registry)
  const steps: NextAction[] = []

  for (const part of parts) {
    const state = stateOf(part, parts)
    const isStart = state === 'queue'
    const step = isStart
      ? startAction(nameOf(part, run.key), state, slots > 0)
      : actionFor(part, run, state, facts.get(part.pr))
    if (isStart) slots -= 1
    if (step) steps.push({ ...step, part: partAddress(run.key, part.pr) })
  }
  return steps
}
