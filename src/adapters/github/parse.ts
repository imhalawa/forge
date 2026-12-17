import type { Reviewer, Signal } from '../../../types'
import { type StateReader, UNMAPPED } from '../../state/vendor-states'
import type { Role } from '../../views/roles'

export type { Reviewer, Signal }

export const FIELDS = 'reviewDecision,latestReviews,reviewRequests,statusCheckRollup,mergeable,isDraft,closed,additions,deletions,changedFiles,mergeCommit,mergedAt'

type Check = { status?: string; conclusion?: string; state?: string }

export const ciOf = (rollup: Check[] | null | undefined, meaning: (raw: unknown) => string): Signal['ci'] => {
  if (!rollup?.length) return null
  const meanings = rollup.map(check => meaning(check.conclusion || check.state || check.status))
  if (meanings.includes('failed')) return 'failed'
  if (meanings.includes('running')) return 'running'
  if (meanings.includes(UNMAPPED)) return UNMAPPED
  return 'passed'
}

export const checksOf = (rollup: Check[] | null | undefined, meaning: (raw: unknown) => string): Signal['checks'] =>
  rollup?.length
    ? { passed: rollup.filter(check => meaning(check.conclusion || check.state || check.status) === 'passed').length, total: rollup.length }
    : undefined

export const THREADS_QUERY = 'query($owner:String!,$name:String!,$number:Int!){repository(owner:$owner,name:$name){pullRequest(number:$number){reviewThreads(first:100){nodes{isResolved isOutdated}}}}}'

export const openThreadsOf = (text: string): number | undefined => {
  try {
    const nodes = JSON.parse(text)?.data?.repository?.pullRequest?.reviewThreads?.nodes
    return Array.isArray(nodes) ? nodes.filter(node => node && !node.isResolved && !node.isOutdated).length : undefined
  } catch { return undefined }
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

export const parseSignal = (text: string, read: StateReader): Signal | null => {
  let v: unknown
  try { v = JSON.parse(text) } catch { return null }
  if (!isObj(v)) return null
  const unmapped: string[] = []
  const meaningIn = (field: string) => (raw: unknown): string => {
    const meaning = read('github', field, raw)
    if (meaning === UNMAPPED && typeof raw === 'string' && !unmapped.includes(raw)) unmapped.push(raw)
    return meaning
  }
  const reviewMeaning = meaningIn('review')
  const reviewers: Reviewer[] = []
  for (const r of Array.isArray(v.latestReviews) ? v.latestReviews : []) {
    const login = isObj(r) && isObj(r.author) && typeof r.author.login === 'string' ? r.author.login : null
    const review = isObj(r) ? reviewMeaning(r.state) : ''
    if (login && (review === 'approved' || review === 'changes')) reviewers.push({ login, review })
  }
  for (const r of Array.isArray(v.reviewRequests) ? v.reviewRequests : []) {
    const name = isObj(r) ? (r.login ?? r.slug ?? r.name) : null
    if (typeof name === 'string' && !reviewers.some(x => x.login === name)) reviewers.push({ login: name, review: 'pending' })
  }
  const num = (k: string) => (typeof v[k] === 'number' ? v[k] as number : 0)
  const mergedAt = typeof v.mergedAt === 'string' ? v.mergedAt : null
  const rollup = Array.isArray(v.statusCheckRollup) ? v.statusCheckRollup as Check[] : null
  const checks = checksOf(rollup, meaningIn('check'))
  const signal: Signal = {
    ci: ciOf(rollup, meaningIn('check')),
    review: reviewMeaning(v.reviewDecision) || null,
    reviewers,
    conflicts: meaningIn('mergeable')(v.mergeable) === 'conflicts',
    draft: v.isDraft === true,
    state: mergedAt ? 'merged' : v.closed === true ? 'closed' : 'open',
    additions: num('additions'),
    deletions: num('deletions'),
    files: num('changedFiles'),
    mergeCommit: isObj(v.mergeCommit) && typeof v.mergeCommit.oid === 'string' ? v.mergeCommit.oid : null,
    mergedAt,
    ...(checks ? { checks } : {}),
  }
  return unmapped.length ? { ...signal, unmapped } : signal
}

export const waitingOn = (s: Signal): readonly [string, Role] | null => {
  if (s.state === 'merged') return null
  if (s.state === 'closed') return ['Closed', 'failed']
  if (s.unmapped?.length) return [`No meaning for ${s.unmapped.join(', ')} in states.json`, 'you']
  if (s.conflicts) return ['Conflicts', 'failed']
  if (s.review === 'changes') return ['Changes requested', 'failed']
  if (s.draft) return ['Draft', 'muted']
  if (s.ci === 'failed') return ['Checks failing', 'failed']
  if (s.review === 'approved') return ['Ready to merge', 'done']
  const pending = s.reviewers.filter(r => r.review === 'pending').map(r => r.login)
  if (pending.length) return [`Waiting on ${pending[0]}${pending.length > 1 ? ` +${pending.length - 1}` : ''}`, 'muted']
  return ['Waiting on review', 'muted']
}

export const CI_ROLE: Record<string, Role> = { passed: 'done', failed: 'failed', running: 'progress', unmapped: 'you' }
