import { type ChangeFacts, commentCounts } from './change'
import type { Lane } from './run'

const OWNED_BY_AN_AGENT: readonly string[] = ['building', 'review', 'changes', 'stopped']
const CLOSED = { summary: 'The pull request was closed without merging.', options: ['Drop this part'] }
const NO_FINDING = { finding: null, stoppedFrom: null }

const openState = ({ checks = [], reviews = [], mergeable, missing }: ChangeFacts): string => {
  const checkStates = checks.map(check => check.state)
  const reviewStates = reviews.map(review => review.state)

  if (checkStates.includes('failed')) return 'failed'
  if (checkStates.includes('waiting')) return 'ci'
  if (mergeable && !missing?.length) return 'call'
  if (reviewStates.includes('approved') && !reviewStates.includes('changes')) return 'approved'
  return checks.length > 0 ? 'passed' : 'open'
}

const stateChanges = (lane: Lane, facts: ChangeFacts): Partial<Lane> => {
  if (facts.state === 'merged') return { state: 'merged', ...NO_FINDING }
  if (facts.state === 'closed') {
    if (lane.prClosed) return {}
    return { state: 'stopped', stoppedFrom: lane.state, prClosed: true, finding: CLOSED }
  }

  const state = openState(facts)
  if (lane.prClosed) return { state, prClosed: false, ...NO_FINDING }
  if (OWNED_BY_AN_AGENT.includes(lane.state)) return {}

  const isFixOnItsWay = lane.state === 'fixed' && state === 'failed'
  return isFixOnItsWay ? {} : { state }
}

const seenChanges = ({ seen }: Lane, facts: ChangeFacts): Partial<Lane> => {
  if (!seen) return {}
  const counts = commentCounts(facts)
  const reviews = Math.min(seen.reviews ?? 0, counts.reviews)
  const reviewComments = Math.min(seen.reviewComments ?? 0, counts.reviewComments)
  return { seen: { ...seen, reviews, reviewComments } }
}

export const followedLane = (lane: Lane, facts: ChangeFacts | undefined): Lane => {
  if (!facts || lane.state === 'merged' || lane.state === 'dropped') return lane
  return { ...lane, ...stateChanges(lane, facts), ...seenChanges(lane, facts) }
}
