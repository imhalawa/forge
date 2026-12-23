import { type Core, Problem } from '../../../packages/sdk/src'
import { changedFiles, gitAddress, workspaceOf } from './code'
import { readComments } from './comments'
import type { ChangedFile } from './types'

export const COMMENTS_LEFT = 'Send or delete your comments first.'
export const OLD_COMMENTS_LEFT = 'The old Forge has comments here. Send or delete them there first.'
export const CHANGED_SINCE = 'The change is not the one you looked at. Read it again, then approve it.'
export const NOTHING_TO_APPROVE = 'There is no file to approve.'

const COLLECTION = 'approvals'

export type Versions = Record<string, string>

export const approvalProblem = (files: ChangedFile[], versions: Versions): string | undefined => {
  const approved = Object.entries(versions)
  if (approved.length === 0) return NOTHING_TO_APPROVE

  const current = new Map(files.map(file => [file.path, file.version]))
  const isSame = approved.every(([path, version]) => current.get(path) === version)
  const staged = files.filter(file => file.isStaged !== false)
  const isAllLooked = staged.every(file => file.path in versions)
  return isSame && isAllLooked ? undefined : CHANGED_SINCE
}

type Request = {
  core: Core
  folder: string
  versions: Versions
  actionId: string
}

export const approve = async ({ core, folder, versions, actionId }: Request) => {
  const { own, old } = await readComments(core, folder)
  if (own.some(comment => !comment.isSent)) throw new Problem('refused', COMMENTS_LEFT)
  if (old.length > 0) throw new Problem('refused', OLD_COMMENTS_LEFT)

  const files = await changedFiles(core, folder)
  const problem = approvalProblem(files, versions)
  if (problem) throw new Problem('changed', problem)

  for (const [path, version] of Object.entries(versions)) {
    await core.request('code.stage@1', {
      address: gitAddress(folder),
      input: { path, version, isStaged: true },
      actionId: `${actionId}:stage:${path}`,
    })
  }
  const { branch } = await workspaceOf(core, folder)
  await core.put(COLLECTION, folder, { versions })
  await core.publish({ name: 'review.approved@1', address: `review:${folder}`, data: { branch } })
  return {}
}

export const isApproved = async (core: Core, folder: string, files: ChangedFile[]): Promise<boolean> => {
  const approval = await core.get<{ versions: Versions }>(COLLECTION, folder)
  if (!approval) return false

  const { versions } = approval.value
  const areStaged = files.filter(file => file.path in versions).every(file => file.isStaged === true)
  return areStaged && !approvalProblem(files, versions)
}
