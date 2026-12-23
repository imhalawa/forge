import { isApproved } from './approve'
import { readComments, toShown } from './comments'
import { isOutdated } from './outdated'
import type { KeptComment } from './review-types'
import type { ReviewedFolder } from './reviewed-folder'
import type { ChangedFile } from './types'

type ReviewedFile = Omit<ChangedFile, 'version' | 'isBinary'> & Partial<ChangedFile>

const UNCHANGED = { state: 'changed', additions: 0, deletions: 0, isStaged: false } as const

const withCommented = (files: ChangedFile[], comments: KeptComment[]): ReviewedFile[] => {
  const commented = [...new Set(comments.map(comment => comment.path))]
  const gone = commented.filter(path => !files.some(file => file.path === path))
  const unchanged = gone.map((path): ReviewedFile => ({ path, ...UNCHANGED }))
  return [...files, ...unchanged]
}

export const readReview = async (reviewed: ReviewedFolder) => {
  const found = await reviewed.readFiles()
  const { branch, base } = await reviewed.readBranch()
  const { own, old } = await readComments(reviewed.core, reviewed.folder)
  const comments = [...own, ...old]

  const files = withCommented(found, comments).map(({ patch, ...file }) => file)
  const shown = comments.map(comment => toShown({ ...comment, isOutdated: isOutdated(comment, found) }))

  return { files, comments: shown, isApproved: await isApproved(reviewed, found), base, branch }
}
