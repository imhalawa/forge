import type { NewLink } from '@imhalawa/forge-sdk'

import type { Settings } from '../settings'
import { changeAddress, folderAddress, partAddress, runAddress, ticketAddress } from './addresses'
import { type Part, partsOf, subTasksOf } from './part'
import type { Run } from './run'

const partLinks = ({ pr, subTask, lane }: Part, key: string, settings: Settings): NewLink[] => {
  const hasPart = { from: runAddress(key), name: 'delivery.has-part', to: partAddress(key, pr) }
  const change = changeAddress(settings, lane?.prUrl)
  if (!change) return [hasPart]

  const delivers = { from: ticketAddress(settings, subTask), name: 'work.delivers', to: change }
  if (!lane?.worktree) return [hasPart, delivers]

  const folder = folderAddress(settings, lane.worktree)
  return [hasPart, delivers, { from: change, name: 'change.built-in', to: folder }]
}

const parentOf = ({ key, record }: Run): string => record.parent ?? record.plan?.parent?.key ?? key

export const linksOf = (run: Run, settings: Settings): NewLink[] => {
  const parent = parentOf(run)
  const contains = subTasksOf(run.record)
    .filter(subTask => subTask !== parent)
    .map(subTask => ({
      from: ticketAddress(settings, parent),
      name: 'work.contains',
      to: ticketAddress(settings, subTask),
    }))
  const fromParts = partsOf(run.record).flatMap(part => partLinks(part, run.key, settings))

  return [...contains, ...fromParts]
}
