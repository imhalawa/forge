import type { ReviewComment } from './review'
import { isOpenThread } from './thread-mark'

export const openThreads = (files: { path: string }[], comments: ReviewComment[]): ReviewComment[] =>
  files.flatMap(({ path }) => comments
    .filter(comment => comment.path === path && isOpenThread(comment))
    .toSorted((one, other) => (one.line ?? 0) - (other.line ?? 0)))

export const nextThread = (open: ReviewComment[], last?: string): ReviewComment | undefined =>
  open[(open.findIndex(({ id }) => id === last) + 1) % open.length]
