import { lookOf } from './looks'
import { nameOf, partsOf, stateOf } from './parts'
import type { Run } from './types'

export const nodeOf = (run: Run, part: string | undefined) => {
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
