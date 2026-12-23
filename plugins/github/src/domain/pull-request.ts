export type ChangeState = 'open' | 'merged' | 'closed'
export type CheckState = 'waiting' | 'passed' | 'failed' | 'skipped'

export type Check = {
  name: string
  state: CheckState
  url?: string
}

export type Review = {
  name: string
  state: string
  url?: string
  commit?: string
}

export type PullRequest = {
  title: string
  number: number
  state: ChangeState
  url: string
  repository: string
  head: string
  base: string
  draft: boolean
  headCommit: string
  mergeCommit?: string
  mergedAt?: string
  author?: string
  additions: number
  deletions: number
  checks: Check[]
  reviews: Review[]
  openThreads?: number
  mergeable: boolean
  missing: string[]
}
