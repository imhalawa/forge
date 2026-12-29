import { type Asked, Problem } from '@imhalawa/forge-sdk'
import { anything, fields, mapOf, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { addressOf } from '../adapters/folder-address'
import { type ReviewedFolder, reviewedFolder } from '../adapters/reviewed-folder'
import { approvalProblem, COMMENTS_LEFT, THREADS_OPEN, type Versions } from '../domain/approval'
import { isToSend } from '../domain/comment'
import { isOpenThread } from '../domain/thread'
import type { Settings } from '../settings'
import { APPROVALS } from '../store/approvals'
import { readComments } from '../store/comments'
import { markReviewed } from '../store/reviewed-marks'

export const about = 'Approves the change and stages it, when nothing is unsent or changed since.'
export const answersFor = ['git']
export const input = fields({ versions: mapOf(text) })
export const output = anything

type Input = ValueOf<typeof input>

export const approve = async (reviewed: ReviewedFolder, versions: Versions) => {
  const { core, folder } = reviewed
  const comments = await readComments(core, folder)
  if (comments.some(isToSend)) throw new Problem('refused', COMMENTS_LEFT)
  if (comments.some(isOpenThread)) throw new Problem('refused', THREADS_OPEN)

  const files = await reviewed.readFiles()
  const problem = approvalProblem(files, versions)
  if (problem) throw new Problem('changed', problem)

  await reviewed.allow(versions)
  for (const [path, version] of Object.entries(versions)) {
    await markReviewed(core, folder, path, version, true)
  }
  const { branch } = await reviewed.readBranch()
  await core.put(APPROVALS, folder, { versions })
  const text = `You approved ${folder.split('/').slice(-2).join('/')}`
  await core.publish({ name: 'review-approved', address: addressOf(folder), data: { branch, text } })
  await core.changed(addressOf(folder))
  return {}
}

export default async (asked: Asked<Settings, Input>) => {
  const reviewed = await reviewedFolder(asked)
  return approve(reviewed, asked.input.versions)
}
