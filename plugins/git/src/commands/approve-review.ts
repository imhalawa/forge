import type { InputOf } from '@imhalawa/forge-catalog'
import { type Asked, Problem } from '@imhalawa/forge-sdk'

import { addressOf } from '../adapters/folder-address'
import { type ReviewedFolder, reviewedFolder } from '../adapters/reviewed-folder'
import { approvalProblem, COMMENTS_LEFT, OLD_COMMENTS_LEFT, type Versions } from '../domain/approval'
import type { Settings } from '../settings'
import { APPROVALS } from '../store/approvals'
import { readComments } from '../store/comments'

export const approve = async (reviewed: ReviewedFolder, versions: Versions) => {
  const { core, folder } = reviewed
  const { own, old } = await readComments(core, folder)
  if (own.some(comment => !comment.isSent)) throw new Problem('refused', COMMENTS_LEFT)
  if (old.length > 0) throw new Problem('refused', OLD_COMMENTS_LEFT)

  const files = await reviewed.readFiles()
  const problem = approvalProblem(files, versions)
  if (problem) throw new Problem('changed', problem)

  for (const [path, version] of Object.entries(versions)) {
    await reviewed.stage(path, version)
  }
  const { branch } = await reviewed.readBranch()
  await core.put(APPROVALS, folder, { versions })
  await core.publish({ name: 'review-approved', address: addressOf(folder), data: { branch } })
  return {}
}

export default async (asked: Asked<Settings, InputOf<'approve-review'>>) => {
  const reviewed = await reviewedFolder(asked)
  return approve(reviewed, asked.input.versions)
}
