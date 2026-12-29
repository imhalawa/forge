import type { ReviewedFolder } from '../adapters/reviewed-folder'
import { approvalProblem, type Versions } from '../domain/approval'
import type { ChangedFile } from '../domain/changed-file'

export const APPROVALS = 'approvals'

export const isApproved = async ({ core, folder }: ReviewedFolder, files: ChangedFile[]): Promise<boolean> => {
  const approval = await core.get<{ versions: Versions }>(APPROVALS, folder)
  if (!approval) return false

  const { versions } = approval.value
  const areStaged = files.filter(file => file.path in versions).every(file => file.isStaged === true)
  return areStaged && !approvalProblem(files, versions)
}
