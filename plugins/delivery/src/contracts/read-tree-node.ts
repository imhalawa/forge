import type { Asked } from '@imhalawa/forge-sdk'

import { parseRunAddress } from '../domain/addresses'
import { nameOf, partsOf, stateOf } from '../domain/part'
import { lookOf } from '../domain/part-look'
import type { Run } from '../domain/run'
import type { Settings } from '../settings'
import { findRun } from '../store/runs'

export const readTreeNode = async ({ core, address }: Asked<Settings>) => {
  const run = await findRun(core, address)
  if (!run) return undefined

  const { part } = parseRunAddress(address)
  return nodeOf(run, part)
}

const nodeOf = (run: Run, part: string | undefined) => {
  const { key, record } = run
  const parts = partsOf(record)

  if (part === undefined) {
    const merged = parts.filter(candidate => candidate.lane?.state === 'merged').length
    const count = { text: `${merged} of ${parts.length} merged` }
    return { label: record.plan?.parent?.title ?? key, icon: 'story', counts: [count] }
  }

  const found = parts.find(candidate => candidate.pr === part)
  if (!found) return undefined

  const look = lookOf(stateOf(found, parts))
  const url = found.lane?.prUrl
  const note = found.lane?.finding?.summary ?? found.row?.hold
  const node = { label: nameOf(found, key), ...look, url: url ?? undefined, note }
  return JSON.parse(JSON.stringify(node))
}
