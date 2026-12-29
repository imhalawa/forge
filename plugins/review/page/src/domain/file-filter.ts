import type { ReviewComment, ReviewFile } from './review'

export const FILE_FILTERS = {
  all: 'All files',
  unreviewed: 'Not reviewed',
  commented: 'With comments',
  suggested: 'With suggestions',
} as const

export type FileFilter = keyof typeof FILE_FILTERS

export const filtered = (files: ReviewFile[], comments: ReviewComment[], filter: FileFilter): ReviewFile[] => {
  if (filter === 'all') return files
  if (filter === 'unreviewed') return files.filter(file => !file.isReviewed)
  const isWanted = filter === 'suggested'
  const paths = new Set(comments.filter(comment => (comment.isSuggested === true) === isWanted).map(one => one.path))
  return files.filter(file => paths.has(file.path))
}
