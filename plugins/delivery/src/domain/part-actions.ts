import type { Settings } from '../settings'
import { partAddress } from './addresses'
import { buildStartOf, slotsOf } from './build-start'
import { type ChangeFacts, commentCounts } from './change'
import { holdOf } from './hold'
import { nameOf, type Part, stateOf } from './part'
import { answeredParts } from './question'
import type { Run } from './run'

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

const hasMergedBase = ({ lane }: Part, { record }: Run): boolean =>
  !!lane?.prUrl && record.lanes.some(other => lane.dependsOn?.includes(other.id) && other.state === 'merged')

const hasNewComments = ({ lane }: Part, facts: ChangeFacts): boolean => {
  const { reviews, reviewComments } = commentCounts(facts)
  return reviews > (lane?.seen?.reviews ?? 0) || reviewComments > (lane?.seen?.reviewComments ?? 0)
}

const startAction = (name: string, hasSlot: boolean, startsByItself: boolean): NextAction => {
  if (!hasSlot) return { who: 'forge', about: `${name} is waiting: too many parts are open. It can start when one `
    + 'is merged or dropped.' }
  const about = `Start building ${name}.`
  return startsByItself ? { who: 'forge', about } : { who: 'agent', skill: 'implement', about }
}

const actionFor = (part: Part, run: Run, state: string, facts: ChangeFacts | undefined): NextAction | undefined => {
  const name = nameOf(part, run.key)
  if (state === 'merged') return undefined
  if (facts?.state === 'merged' || facts?.state === 'closed') {
    return { who: 'forge', about: `Updating ${name}: its pull request was ${facts.state}.` }
  }
  if (answeredParts(run).has(part.pr)) {
    const skill = part.lane?.prUrl ? 'ship' : 'implement'
    return { who: 'agent', skill, about: `Continue ${name} using your answer.` }
  }
  if (state === 'stopped') {
    const why = part.lane?.finding?.summary ?? 'it needs your answer.'
    return { who: 'you', about: `${name} stopped: ${why}` }
  }
  if (hasMergedBase(part, run)) {
    return { who: 'agent', skill: 'ship', about: `Rebase ${name}: the branch it was built on has merged.` }
  }
  if (facts && hasNewComments(part, facts)) {
    return { who: 'agent', skill: 'ship', about: `Handle the review comments on ${name}.` }
  }
  if (isReadyToMerge(state, facts)) {
    const hold = holdOf(part, run)
    if (hold) return { who: 'forge', about: `${name} is on hold: ${hold}` }
    return { who: 'you', skill: 'ship', about: `${name} is ready to merge. Merge it?` }
  }
  if (state === 'approved' && !part.lane?.prUrl) {
    return { who: 'agent', skill: 'ship', about: `${name} is approved: commit it and open its pull request.` }
  }
  if (state === 'review') return { who: 'you', skill: 'ship', about: `${name} is ready for your review.` }

  const hasFailed = JUDGED.includes(state) || facts?.checks?.some(check => check.state === 'failed')
  if (hasFailed) {
    return { who: 'agent', skill: 'ship', about: `Fix the failed checks or requested changes on ${name}.` }
  }
  if (FOLLOWED.includes(state)) return { who: 'forge', about: `Waiting for checks and reviews on ${name}.` }
  if (state === BEING_BUILT) return { who: 'forge', about: `${name} is being built.` }
  return undefined
}

export const partActions = (
  run: Run,
  parts: Part[],
  facts: Map<string, ChangeFacts>,
  settings: Settings,
  goneBuilds: Set<string>,
): NextAction[] => {
  let slots = slotsOf(run)
  const steps: NextAction[] = []

  for (const part of parts) {
    const state = stateOf(part, parts)
    const name = nameOf(part, run.key)
    const isStart = state === 'queue'
    const startsByItself = settings.startsBuilding && !!buildStartOf(part, parts, run)

    const known = facts.get(part.lane?.prUrl ?? '')
    let step = isStart ? startAction(name, slots > 0, startsByItself) : actionFor(part, run, state, known)
    if (goneBuilds.has(part.pr)) {
      step = { who: 'agent', skill: 'implement', about: `The build session for ${name} is inactive. Continue its `
        + 'work.' }
    }
    if (isStart) slots -= 1
    if (step) steps.push({ ...step, part: partAddress(run.key, part.pr) })
  }
  return steps
}
