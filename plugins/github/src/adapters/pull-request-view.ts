import { meaningOf } from './github-words'
import type { ChangeState, Check, CheckState, PullRequest, Review } from '../domain/pull-request'
import type { States } from '../settings'

type Author = { login?: string }

type ViewCheck = {
  name?: string
  context?: string
  status?: string
  conclusion?: string
  state?: string
  detailsUrl?: string
  targetUrl?: string
}

type ViewReview = {
  author?: Author
  state?: string
  commit?: { oid?: string }
}

export type View = {
  number: number
  title: string
  url: string
  headRefName: string
  baseRefName: string
  headRefOid: string
  mergeCommit?: { oid?: string } | null
  mergedAt?: string | null
  closed?: boolean
  isDraft?: boolean
  author?: Author
  additions?: number
  deletions?: number
  statusCheckRollup?: ViewCheck[] | null
  latestReviews?: ViewReview[]
  reviews?: ViewReview[]
  reviewRequests?: { login?: string; slug?: string; name?: string }[]
  reviewDecision?: string
  mergeable?: string
  mergeStateStatus?: string
}

export const VIEW_FIELDS = [
  'number', 'title', 'url', 'headRefName', 'baseRefName', 'headRefOid', 'mergeCommit', 'mergedAt', 'closed',
  'isDraft', 'author', 'additions', 'deletions', 'statusCheckRollup', 'latestReviews', 'reviews',
  'reviewRequests', 'reviewDecision', 'mergeable', 'mergeStateStatus',
].join(',')

const CHECK_STATES: Record<string, CheckState> = {
  passed: 'passed',
  failed: 'failed',
  skipped: 'skipped',
  running: 'waiting',
}

export const rawCheckWord = (check: ViewCheck): string | undefined => check.conclusion || check.state || check.status

const checkOf = (check: ViewCheck, states: States): Check => {
  const meaning = meaningOf(states, 'check', rawCheckWord(check))
  const name = check.name ?? check.context ?? 'Unnamed check'
  const url = check.detailsUrl ?? check.targetUrl
  return { name, state: CHECK_STATES[meaning ?? ''] ?? 'waiting', ...(url ? { url } : {}) }
}

const commitOf = (review: ViewReview, all: ViewReview[]): string | undefined => {
  const isSame = (other: ViewReview) => other.author?.login === review.author?.login && other.state === review.state
  return review.commit?.oid || all.findLast(isSame)?.commit?.oid
}

const reviewsOf = (view: View, states: States): Review[] => {
  const given = (view.latestReviews ?? []).flatMap(review => {
    const name = review.author?.login
    const state = meaningOf(states, 'review', review.state)
    if (!name || (state !== 'approved' && state !== 'changes')) return []

    const commit = commitOf(review, view.reviews ?? [])
    return [{ name, state, ...(commit ? { commit } : {}) }]
  })

  const requested = (view.reviewRequests ?? []).flatMap(request => {
    const name = request.login ?? request.slug ?? request.name
    const hasReviewed = given.some(review => review.name === name)
    return name && !hasReviewed ? [{ name, state: 'pending' }] : []
  })

  return [...given, ...requested]
}

const stateOf = (view: View): ChangeState => {
  if (view.mergedAt) return 'merged'
  return view.closed ? 'closed' : 'open'
}

export const factsOfView = (
  view: View,
  repository: string,
  states: States,
): PullRequest => ({
  title: view.title,
  number: view.number,
  state: stateOf(view),
  url: view.url,
  repository,
  head: view.headRefName,
  base: view.baseRefName,
  draft: view.isDraft === true,
  headCommit: view.headRefOid,
  ...(view.mergeCommit?.oid ? { mergeCommit: view.mergeCommit.oid } : {}),
  ...(view.mergedAt ? { mergedAt: view.mergedAt } : {}),
  ...(view.author?.login ? { author: view.author.login } : {}),
  additions: view.additions ?? 0,
  deletions: view.deletions ?? 0,
  checks: (view.statusCheckRollup ?? []).map(check => checkOf(check, states)),
  reviews: reviewsOf(view, states),
  mergeable: false,
  missing: [],
})
