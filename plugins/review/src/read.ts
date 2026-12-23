import type { Core } from '../../../packages/sdk/src'
import { isApproved } from './approve'
import { changedFiles, workspaceOf } from './code'
import { readComments, toShown } from './comments'
import { isOutdated } from './outdated'
import type { ChangedFile, KeptComment } from './types'

const withCommented = (files: ChangedFile[], comments: KeptComment[]): ChangedFile[] => {
  const commented = [...new Set(comments.map(comment => comment.path))]
  const gone = commented.filter(path => !files.some(file => file.path === path))
  const unchanged = gone.map(path => ({ path, state: 'changed', additions: 0, deletions: 0, isStaged: false }))
  return [...files, ...unchanged]
}

export const readReview = async (core: Core, folder: string) => {
  const found = await changedFiles(core, folder)
  const { branch, base } = await workspaceOf(core, folder)
  const { own, old } = await readComments(core, folder)
  const comments = [...own, ...old]

  const files = withCommented(found, comments).map(({ patch, ...file }) => file)
  const shown = comments.map(comment => toShown({ ...comment, isOutdated: isOutdated(comment, found) }))

  return { files, comments: shown, isApproved: await isApproved(core, folder, found), base, branch }
}
