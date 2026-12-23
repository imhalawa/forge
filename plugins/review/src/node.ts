import type { Core } from '../../../packages/sdk/src'
import { readReview } from './read'

export const toNode = async (core: Core, folder: string) => {
  const { files, comments, isApproved, branch } = await readReview(core, folder)
  const unsent = comments.filter(comment => !comment.isSent).length
  const counts = [{ text: `${files.length} files` }]
  if (unsent > 0) counts.push({ text: `${unsent} unsent comments` })

  return {
    label: `Review of ${branch}`,
    icon: 'review',
    state: isApproved ? 'approved' : undefined,
    tone: isApproved ? 'good' : 'attention',
    counts,
  }
}
