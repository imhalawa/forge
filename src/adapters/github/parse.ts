import type { Reviewer, ReviewThread, Signal } from '../../../types'
import { type StateReader, UNMAPPED } from '../../state/vendor-states'
import type { Role } from '../../views/role'
import { isObject } from '../../state/guards'

export type { Reviewer, ReviewThread, Signal }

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

export const THREADS_QUERY = 'query($owner:String!,$name:String!,$number:Int!){repository(owner:$owner,name:$name){pullRequest(number:$number){reviewThreads(first:100){nodes{isResolved isOutdated path line comments(first:1){nodes{author{login} body url copilotCodeReviewSeverity}}}}}}}'

type ThreadNode = { isResolved?: boolean; isOutdated?: boolean; path?: string; line?: number | null; comments?: { nodes?: { author?: { login?: string } | null; body?: string; url?: string; copilotCodeReviewSeverity?: string | null }[] } }

const SEVERITIES: Record<string, ReviewThread['severity']> = { LOW: 'low', MEDIUM: 'medium', HIGH: 'high' }

const firstLine = (body: string): string => body.split('\n').map(line => line.trim()).find(Boolean) ?? ''

export const threadsOf = (text: string): ReviewThread[] | undefined => {
  try {
    const nodes: unknown = JSON.parse(text)?.data?.repository?.pullRequest?.reviewThreads?.nodes
    if (!Array.isArray(nodes)) return undefined
    return nodes.filter(isObject).map(node => {
      const thread = node as ThreadNode
      const comment = thread.comments?.nodes?.[0]
      const severity = SEVERITIES[comment?.copilotCodeReviewSeverity ?? '']
      return {
        status: thread.isResolved ? 'resolved' : thread.isOutdated ? 'outdated' : 'open',
        author: comment?.author?.login ?? '',
        text: firstLine(comment?.body ?? ''),
        ...(comment?.url ? { url: comment.url } : {}),
        ...(thread.path ? { path: thread.path } : {}),
        ...(typeof thread.line === 'number' ? { line: thread.line } : {}),
        ...(severity ? { severity } : {}),
      }
    })
  } catch { return undefined }
}

export const openThreadsOf = (text: string): number | undefined => threadsOf(text)?.filter(thread => thread.status === 'open').length


export const parseSignal = (text: string, read: StateReader): Signal | null => {
  let value: unknown
  try { value = JSON.parse(text) } catch { return null }
  if (!isObject(value)) return null
  const unmapped: string[] = []
  const meaningIn = (field: string) => (raw: unknown): string => {
    const meaning = read('github', field, raw)
    if (meaning === UNMAPPED && typeof raw === 'string' && !unmapped.includes(raw)) unmapped.push(raw)
    return meaning
  }
  const reviewMeaning = meaningIn('review')
  const reviewers: Reviewer[] = []
  for (const report of Array.isArray(value.latestReviews) ? value.latestReviews : []) {
    const login = isObject(report) && isObject(report.author) && typeof report.author.login === 'string' ? report.author.login : null
    const review = isObject(report) ? reviewMeaning(report.state) : ''
    if (login && (review === 'approved' || review === 'changes')) reviewers.push({ login, review })
  }
  for (const reportItem of Array.isArray(value.reviewRequests) ? value.reviewRequests : []) {
    const name = isObject(reportItem) ? (reportItem.login ?? reportItem.slug ?? reportItem.name) : null
    if (typeof name === 'string' && !reviewers.some(reviewer => reviewer.login === name)) reviewers.push({ login: name, review: 'pending' })
  }
  const numberItem = (key: string) => (typeof value[key] === 'number' ? value[key] as number : 0)
  const mergedAt = typeof value.mergedAt === 'string' ? value.mergedAt : null
  const rollup = Array.isArray(value.statusCheckRollup) ? value.statusCheckRollup as Check[] : null
  const checks = checksOf(rollup, meaningIn('check'))
  const signal: Signal = {
    ci: ciOf(rollup, meaningIn('check')),
    review: reviewMeaning(value.reviewDecision) || null,
    reviewers,
    conflicts: meaningIn('mergeable')(value.mergeable) === 'conflicts',
    draft: value.isDraft === true,
    state: mergedAt ? 'merged' : value.closed === true ? 'closed' : 'open',
    additions: numberItem('additions'),
    deletions: numberItem('deletions'),
    files: numberItem('changedFiles'),
    mergeCommit: isObject(value.mergeCommit) && typeof value.mergeCommit.oid === 'string' ? value.mergeCommit.oid : null,
    mergedAt,
    ...(checks ? { checks } : {}),
  }
  return unmapped.length ? { ...signal, unmapped } : signal
}

export const waitingOn = (signal: Signal): readonly [string, Role] | null => {
  if (signal.state === 'merged') return null
  if (signal.state === 'closed') return ['Closed', 'failed']
  if (signal.unmapped?.length) return [`No meaning for ${signal.unmapped.join(', ')} in states.json`, 'you']
  if (signal.conflicts) return ['Conflicts', 'failed']
  if (signal.review === 'changes') return ['Changes requested', 'failed']
  if (signal.draft) return ['Draft', 'muted']
  if (signal.ci === 'failed') return ['Checks failing', 'failed']
  if (signal.review === 'approved') return ['Ready to merge', 'done']
  const pending = signal.reviewers.filter(reviewer => reviewer.review === 'pending').map(reviewer => reviewer.login)
  if (pending.length) return [`Waiting on ${pending[0]}${pending.length > 1 ? ` +${pending.length - 1}` : ''}`, 'muted']
  return ['Waiting on review', 'muted']
}

export const CI_ROLE: Record<string, Role> = { passed: 'done', failed: 'failed', running: 'progress', unmapped: 'you' }
