import type { Hunk } from './revert'
import type { TestRun } from './test-run'

export type ReviewFile = {
  path: string
  state: string
  additions?: number
  deletions?: number
  isReviewed?: boolean
  hasSince?: boolean
  version?: string
}

export type Side = 'old' | 'new'

export type Reply = { id: string; from: 'you' | 'agent'; text: string }

export type ThreadState = 'waiting' | 'working' | 'answered' | 'resolved'

export type ReviewComment = {
  id: string
  path: string
  text: string
  line?: number
  endLine?: number
  code?: string
  side?: Side
  version?: string
  isSent?: boolean
  isOutdated?: boolean
  isSuggested?: boolean
  state?: ThreadState
  replies?: Reply[]
  problem?: string
}

export type SummarizedFile = {
  path: string
  line: string
}

export type Summary = {
  what: string
  why: string
  flow?: string
  groups: { name: string; files: SummarizedFile[] }[]
  isOutdated?: boolean
}

export type Review = {
  files: ReviewFile[]
  comments: ReviewComment[]
  isApproved?: boolean
  base?: string
  branch?: string
  session?: string
  tests?: TestRun
  summary?: Summary
}

export type DiffFile = {
  path: string
  state?: string
  isStaged?: boolean
  version?: string
  patch?: string
  isBinary?: boolean
}

export type Diff = {
  files: DiffFile[]
  isCut?: boolean
}

export type Writing = {
  path: string
  line?: number
  endLine?: number
  code?: string
  side: Side
  id?: string
  text: string
}

export type LineRange = { side: Side; line: number; endLine: number; code: string }

export type FileActions = {
  write: (writing?: Writing) => void
  type: (text: string) => void
  save: (writing: Writing, text: string) => Promise<void>
  remove: (comment: ReviewComment) => void
  keep: (comment: ReviewComment) => void
  reply: (comment: ReviewComment, text: string) => Promise<boolean>
  resolve: (comment: ReviewComment) => void
  mark: (file: ReviewFile) => void
  open: (file: ReviewFile) => void
  revert: (file: DiffFile, hunk?: Hunk) => Promise<boolean>
}

export type Shown = { address: string; path: string }

export type Picking = Shown & { at: number }

export type Folding = { address: string; isOpen: boolean; at: number }
