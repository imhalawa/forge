import type { Core } from '@imhalawa/forge-sdk'

import { approvalProblem, type Versions } from '../domain/approval'
import type { ChangedFile } from '../domain/changed-file'

const APPROVALS = 'approvals'

export const saveApproval = async (core: Core, folder: string, versions: Versions): Promise<void> => {
  await core.put(APPROVALS, folder, { versions })
}

export const isApproved = async (core: Core, folder: string, files: ChangedFile[]): Promise<boolean> => {
  const approval = await core.get<{ versions: Versions }>(APPROVALS, folder)
  if (!approval) return false

  const { versions } = approval.value
  const areStaged = files.filter(file => file.path in versions).every(file => file.isStaged === true)
  return areStaged && !approvalProblem(files, versions)
}
