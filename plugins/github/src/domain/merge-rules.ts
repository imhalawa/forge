import type { CheckState, PullRequest } from './pull-request'

export type Meanings = {
  review: string
  mergeable: string
  mergeState: string
  unknownWords: string[]
}

export type Threads = {
  open: number
  unresolved: number
  isCut: boolean
}

type Rules = {
  meanings: Meanings
  threads?: Threads
  defaultBranch: string
}

export const refusalOf = (facts: PullRequest, headCommit: string): string | undefined => {
  if (facts.state !== 'open') return `This pull request is already ${facts.state}.`
  if (facts.headCommit !== headCommit) return 'The head commit changed since you last viewed this pull request. '
    + 'Review it again, then merge.'
  if (facts.missing.length > 0 || !facts.mergeable) return `Not ready to merge. ${facts.missing.join('. ')}.`
  return undefined
}

const checksIn = (facts: PullRequest, state: CheckState): string =>
  facts.checks
    .filter(check => check.state === state)
    .map(check => check.name)
    .join(', ')

const reviewProblem = (facts: PullRequest, review: string): string | undefined => {
  const named = (state: string) =>
    facts.reviews
      .filter(entry => entry.state === state)
      .map(entry => entry.name)
      .join(', ')

  if (review === 'changes') return `Changes requested by ${named('changes') || 'a reviewer'}`
  if (review !== 'required') return undefined

  const waitingOn = named('pending')
  return waitingOn ? `Waiting for approval from ${waitingOn}` : 'An approval is missing'
}

const threadProblem = (threads: Threads | undefined): string | undefined => {
  if (!threads) return 'The review threads could not be read'
  if (threads.isCut) return 'More than 100 review threads, so they cannot all be checked'
  if (threads.unresolved === 0) return undefined
  return `Unresolved review threads: ${threads.unresolved}`
}

export const missingOf = (facts: PullRequest, { meanings, threads, defaultBranch }: Rules): string[] => {
  const failed = checksIn(facts, 'failed')
  const waiting = checksIn(facts, 'waiting')
  const { mergeState, mergeable, review, unknownWords } = meanings

  const problems = [
    facts.draft && 'The pull request is a draft',
    mergeable === 'conflicts' && 'It has merge conflicts',
    reviewProblem(facts, review),
    failed && `Failed checks: ${failed}`,
    waiting && `Unfinished checks: ${waiting}`,
    threadProblem(threads),
    facts.base !== defaultBranch && `It targets ${facts.base}, not the default branch ${defaultBranch}`,
    unknownWords.length > 0 && `Unknown GitHub status: ${unknownWords.join(', ')}. Add it to "Status values" in `
      + 'the GitHub settings',
    mergeState !== 'clean' && `GitHub reports this pull request is ${mergeState || 'not ready to merge'}`,
  ]
  return problems.filter(problem => typeof problem === 'string' && problem !== '') as string[]
}
