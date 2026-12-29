import type { Part } from './part'
import type { Run } from './run'

export const holdOf = ({ row }: Part, { record }: Run): string | undefined => {
  if (row?.hold) return row.hold

  const after = row?.mergeAfter
  if (!after) return undefined

  const base = record.plan?.prs.find(other => other.pr === after.pr)
  const isDeployed = record.deploy?.[base?.subTask ?? '']?.[after.deployedTo] === 'done'
  return isDeployed ? undefined : `it can be merged after ${base?.name ?? after.pr} is deployed to ${after.deployedTo}`
}
