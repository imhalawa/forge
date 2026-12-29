import type { ReviewComment } from './review'
import { isOpenThread } from './thread-mark'

const inFileOrder = (files: { path: string }[], comments: ReviewComment[]): ReviewComment[] =>
  files.flatMap(({ path }) => comments
    .filter(comment => comment.path === path)
    .toSorted((one, other) => (one.line ?? 0) - (other.line ?? 0)))

export const openThreads = (files: { path: string }[], comments: ReviewComment[]): ReviewComment[] =>
  inFileOrder(files, comments.filter(isOpenThread))

export const suggestions = (files: { path: string }[], comments: ReviewComment[]): ReviewComment[] =>
  inFileOrder(files, comments.filter(comment => comment.isSuggested))

export const nextThread = (open: ReviewComment[], last?: string): ReviewComment | undefined =>
  open[(open.findIndex(({ id }) => id === last) + 1) % open.length]
