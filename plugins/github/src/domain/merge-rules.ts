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
  if (facts.state !== 'open') return `It is already ${facts.state}.`
  if (facts.headCommit !== headCommit) return 'It has another head commit than the one you looked at.'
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

  if (review === 'changes') return `Changes were requested by ${named('changes') || 'a reviewer'}`
  if (review !== 'required') return undefined

  const waitingOn = named('pending')
  return waitingOn ? `An approval is missing, waiting on ${waitingOn}` : 'An approval is missing'
}

const threadProblem = (threads: Threads | undefined): string | undefined => {
  if (!threads) return 'The review threads could not be read'
  if (threads.isCut) return 'There are too many review threads to check them all'
  if (threads.unresolved === 0) return undefined
  return `${threads.unresolved} review threads are not resolved`
}

export const missingOf = (facts: PullRequest, { meanings, threads, defaultBranch }: Rules): string[] => {
  const failed = checksIn(facts, 'failed')
  const waiting = checksIn(facts, 'waiting')
  const { mergeState, mergeable, review, unknownWords } = meanings

  const problems = [
    facts.draft && 'It is a draft',
    mergeable === 'conflicts' && 'It has conflicts',
    reviewProblem(facts, review),
    failed && `Failed checks: ${failed}`,
    waiting && `Waiting checks: ${waiting}`,
    threadProblem(threads),
    facts.base !== defaultBranch && `It targets ${facts.base}, not the default branch ${defaultBranch}`,
    unknownWords.length > 0 && `No meaning in the state words for ${unknownWords.join(', ')}`,
    mergeState !== 'clean' && `GitHub says it is ${mergeState || 'not ready to merge'}`,
  ]
  return problems.filter(problem => typeof problem === 'string' && problem !== '') as string[]
}
