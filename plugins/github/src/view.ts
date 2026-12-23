import type { ChangeFacts, ChangeState, Check, CheckState, Review, States } from './types'

export const VIEW_FIELDS = [
  'number', 'title', 'url', 'headRefName', 'baseRefName', 'headRefOid', 'mergeCommit', 'mergedAt', 'closed',
  'isDraft', 'author', 'additions', 'deletions', 'statusCheckRollup', 'latestReviews', 'reviews',
  'reviewRequests', 'reviewDecision', 'mergeable', 'mergeStateStatus',
].join(',')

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

export type Meanings = {
  review: string
  mergeable: string
  mergeState: string
  unknownWords: string[]
}

export const meaningOf = (states: States, field: string, word: string | undefined): string | undefined =>
  word ? states[field]?.[word] : ''

const CHECK_STATES: Record<string, CheckState> = {
  passed: 'passed',
  failed: 'failed',
  skipped: 'skipped',
  running: 'waiting',
}

const rawCheckWord = (check: ViewCheck): string | undefined => check.conclusion || check.state || check.status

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

const unknownWordsOf = (view: View, states: States): string[] => {
  const words: [string, string | undefined][] = [
    ...(view.statusCheckRollup ?? []).map((check): [string, string | undefined] => ['check', rawCheckWord(check)]),
    ['review', view.reviewDecision],
    ['mergeable', view.mergeable],
    ['mergeState', view.mergeStateStatus],
  ]
  const unknown = words.filter(([field, word]) => meaningOf(states, field, word) === undefined)
  return [...new Set(unknown.map(([, word]) => word!))]
}

export const meaningsOf = (view: View, states: States): Meanings => ({
  review: meaningOf(states, 'review', view.reviewDecision) ?? '',
  mergeable: meaningOf(states, 'mergeable', view.mergeable) ?? '',
  mergeState: meaningOf(states, 'mergeState', view.mergeStateStatus) ?? '',
  unknownWords: unknownWordsOf(view, states),
})

const stateOf = (view: View): ChangeState => {
  if (view.mergedAt) return 'merged'
  return view.closed ? 'closed' : 'open'
}

export const factsOfView = (
  view: View,
  repository: string,
  states: States,
): ChangeFacts => ({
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
