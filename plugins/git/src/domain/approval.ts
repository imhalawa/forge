import type { ChangedFile } from './changed-file'

export type Versions = Record<string, string>

export const COMMENTS_LEFT = 'Send or delete your comments first.'
export const OLD_COMMENTS_LEFT = 'The old Forge has comments here. Send or delete them there first.'
export const CHANGED_SINCE = 'The change is not the one you looked at. Read it again, then approve it.'
const NOTHING_TO_APPROVE = 'There is no file to approve.'

export const approvalProblem = (files: ChangedFile[], versions: Versions): string | undefined => {
  const approved = Object.entries(versions)
  if (approved.length === 0) return NOTHING_TO_APPROVE

  const current = new Map(files.map(file => [file.path, file.version]))
  const isSame = approved.every(([path, version]) => current.get(path) === version)
  const staged = files.filter(file => file.isStaged !== false)
  const isAllLooked = staged.every(file => file.path in versions)
  return isSame && isAllLooked ? undefined : CHANGED_SINCE
}
