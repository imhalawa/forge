import { existsSync } from 'node:fs'

import { changeAddress, folderAddress } from './addresses'
import { lookOf, type Look } from './looks'
import { isEveryLive, isLive, nameOf, partsOf, stateOf, subTasksOf } from './parts'
import type { Criterion, Part, Run, Settings } from './types'

type Row = Partial<Look> & {
  label: string
  url?: string
  note?: string
  counts?: { text: string }[]
  actions?: { label: string; icon: string; contract: string; address: string }[]
  rows?: Row[]
}

const REVIEW_CONTRACT = 'review.read@1'

const isShownAsChange = (part: Part, settings: Settings): boolean => {
  const needsAnswer = part.lane?.state === 'stopped'
  return !needsAnswer && changeAddress(settings, part.lane?.prUrl) !== undefined
}

const reviewActions = ({ lane }: Part, settings: Settings): Row['actions'] => {
  if (lane?.state !== 'review' || !lane.worktree || !existsSync(lane.worktree)) return undefined
  const address = folderAddress(settings, lane.worktree)
  return [{ label: 'Review', icon: 'review', contract: REVIEW_CONTRACT, address }]
}

const laneRow = (part: Part, parts: Part[], key: string, settings: Settings): Row => {
  const look = lookOf(stateOf(part, parts))
  const url = part.lane?.prUrl
  const note = part.lane?.finding?.summary ?? part.row?.hold
  const rules = part.row?.rules ?? []
  const isBuilding = part.lane?.state === 'building' && rules.length > 0
  const counts = isBuilding ? [{ text: `${part.lane?.rules?.done.length ?? 0} of ${rules.length} rules` }] : undefined

  const actions = reviewActions(part, settings)

  return {
    label: nameOf(part, key),
    ...look,
    ...(url ? { url } : {}),
    ...(note ? { note } : {}),
    ...(counts ? { counts } : {}),
    ...(actions ? { actions } : {}),
  }
}

const criterionLook = (result: string | undefined, waitsForYou: boolean): Look => {
  if (result === 'passed') return { state: 'Holds', icon: 'done', tone: 'good' }
  if (result === 'failed') return { state: 'Does not hold', icon: 'fail', tone: 'bad' }
  if (waitsForYou) return { state: 'Waits for your check', icon: 'you', tone: 'attention' }
  return { state: 'Not checked', icon: 'pending', tone: 'neutral' }
}

const criterionRow = (criterion: Criterion, result: string | undefined, isReady: boolean): Row => {
  const isForge = criterion.by === 'forge'
  const look = criterionLook(result, !isForge && isReady)
  const source = criterion.source ? ` in ${criterion.source}` : ''
  const note = isForge ? `Forge checks it${source}` : undefined
  return { label: criterion.criterion, ...look, ...(note ? { note } : {}) }
}

const criteriaRow = (rows: Row[]): Row => {
  const met = rows.filter(row => row.icon === 'done').length
  const hasFailed = rows.some(row => row.icon === 'fail')
  const isWaiting = rows.some(row => row.icon === 'you')
  let look = criterionLook(undefined, false)
  if (isWaiting) look = criterionLook(undefined, true)
  if (met === rows.length) look = criterionLook('passed', false)
  if (hasFailed) look = criterionLook('failed', false)

  return { label: 'Acceptance criteria', ...look, counts: [{ text: `${met} of ${rows.length}` }], rows }
}

export const runOfTicket = (runs: Run[], ticket: string): Run | undefined =>
  runs.find(run => run.key === ticket) ?? runs.find(run => subTasksOf(run.record).includes(ticket))

export const rowsOf = (run: Run, ticket: string, settings: Settings): Row[] => {
  const { key, record } = run
  const isParent = key === ticket
  const parts = partsOf(record)
  const shownParts = parts.filter(part => part.subTask === ticket && !isShownAsChange(part, settings))
  const laneRows = shownParts.map(part => laneRow(part, parts, key, settings))

  const gaps = isParent ? Object.values(record.gaps ?? {}).filter(gap => gap.state === 'planning') : []
  const gapRows = gaps.map(gap => ({ label: 'Planning a missing piece', icon: 'progress', note: gap.gap }))

  const criteria = (record.plan?.done ?? []).flatMap((criterion, index): Row[] => {
    const isOwn = criterion.subTask ? criterion.subTask === ticket : isParent
    if (!isOwn) return []

    const isReady = criterion.subTask ? isLive(record, ticket, settings) : isEveryLive(record, settings)
    return [criterionRow(criterion, record.verify?.[String(index)], isReady)]
  })

  const criteriaRows = criteria.length > 0 ? [criteriaRow(criteria)] : []
  return [...gapRows, ...laneRows, ...criteriaRows]
}
