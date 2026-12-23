import { nameOf, type Part, partsOf, stateOf } from './part'
import type { Lane, PlanRow, Run } from './run'
import { freeSlots, type Registry } from './run-commands/lanes'

export type BuildStart = {
  name: string
  row: PlanRow & { repo: string; base: string }
  lane: Lane & { branch: string }
  baseRef: string
}

const SLUG_WORDS = 4
const LANE_NUMBER = /^wt-(\d+)$/u
const DEFAULT_SLOTS = 4

const slugOf = (row: PlanRow, name: string): string => {
  if (row.slug) return row.slug
  const words = name.toLowerCase().match(/[a-z0-9]+/gu) ?? []
  return words.slice(0, SLUG_WORDS).join('-')
}

const nextLaneId = (lanes: Lane[]): string => {
  const numbers = lanes.map(lane => Number(LANE_NUMBER.exec(lane.id)?.[1] ?? 0))
  return `wt-${Math.max(0, ...numbers) + 1}`
}

const openBasesOf = ({ lane, row }: Part, parts: Part[]): Part[] => {
  const bases = parts.filter(other => {
    const isInPlan = row?.dependsOn?.includes(other.pr)
    const isInLane = !!other.lane && lane?.dependsOn?.includes(other.lane.id)
    return isInPlan || isInLane
  })
  return bases.filter(base => base.lane?.state !== 'merged')
}

export const buildStartOf = (part: Part, parts: Part[], { key, record }: Run): BuildStart | undefined => {
  const { row, lane } = part
  if (!row?.repo || !row.base || stateOf(part, parts) !== 'queue') return undefined

  const [base, ...others] = openBasesOf(part, parts)
  const isBasePushed = !base || (!!base.lane?.prUrl && !!base.lane.branch)
  if (others.length > 0 || !isBasePushed) return undefined

  const name = nameOf(part, key)
  const target = base?.lane?.branch ?? row.base
  return {
    name,
    row: { ...row, repo: row.repo, base: row.base },
    baseRef: base ? target : `origin/${target}`,
    lane: {
      ...lane,
      id: lane?.id ?? nextLaneId(record.lanes),
      pr: part.pr,
      subTask: part.subTask,
      repo: row.repo,
      branch: lane?.branch ?? `${key}-${slugOf(row, name)}`,
      base: target,
      dependsOn: base?.lane ? [base.lane.id] : [],
      state: 'building',
    },
  }
}

export const slotsOf = ({ record }: Run): number => {
  const registry = { ...record, maxLanes: record.maxLanes ?? DEFAULT_SLOTS }
  return freeSlots(registry as unknown as Registry)
}

export const nextStart = (run: Run): BuildStart | undefined => {
  if (slotsOf(run) <= 0) return undefined
  const parts = partsOf(run.record)
  return parts.map(part => buildStartOf(part, parts, run)).find(start => start !== undefined)
}
