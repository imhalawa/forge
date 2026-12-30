import type { Asked } from '@imhalawa/forge-sdk'
import { existsSync } from 'node:fs'
import { anything, fields, list, text } from '@imhalawa/forge-sdk/shapes'

import { readQuietBuilds } from '../adapters/quiet-builds'
import { withTrackerTickets } from '../adapters/tracker-tickets'
import { changeAddress, folderAddress, keyOfTicketAddress, runAddress } from '../domain/addresses'
import { isEveryLive, isLive, nameOf, type Part, partsOf, stateOf, subTasksOf } from '../domain/part'
import { type Look, lookOf } from '../domain/part-look'
import { MERGE, openQuestions } from '../domain/question'
import type { Criterion, Run, RunRecord } from '../domain/run'
import type { Settings } from '../settings'

const action = fields(
  { label: text },
  { command: text, open: text, address: text, icon: text, input: anything, confirm: text },
)
const look = { state: text, icon: text, tone: text, note: text, counts: list(fields({ text })) }
const criterion = fields({ label: text }, look)
const row = fields({ label: text }, { ...look, url: text, actions: list(action), rows: list(criterion) })

export const about = 'Extra tree rows for a ticket: parts that have no pull request yet, acceptance criteria, and '
  + 'the planned title.'
export const output = fields({ rows: list(row) }, { label: text })

type Action = {
  label: string
  command?: string
  open?: string
  address?: string
  icon?: string
  input?: unknown
  confirm?: string
}

type Row = Partial<Look> & {
  label: string
  url?: string
  note?: string
  counts?: { text: string }[]
  actions?: Action[]
  rows?: Row[]
}

export default async ({ core, settings, address }: Asked<Settings>) => {
  const ticket = keyOfTicketAddress(settings, address)
  if (!ticket) return undefined

  const documents = await core.list<RunRecord>('runs')
  const runs = documents.map(document => ({ key: document.key, record: document.value }))
  const run = runOfTicket(runs, ticket)
  if (!run) return undefined

  const record = await withTrackerTickets(core, run.record, settings)
  const label = labelOf({ ...run, record }, ticket)
  const quiet = await readQuietBuilds(core, record)
  return { rows: rowsOf({ ...run, record }, ticket, settings, quiet), ...(label ? { label } : {}) }
}

export const labelOf = ({ record }: Run, ticket: string): string | undefined => {
  const { parent, tasks = [], prs = [] } = record.plan ?? {}
  const title = parent?.key === ticket
    ? parent.title
    : tasks.find(task => task.key === ticket)?.title ?? prs.find(row => row.subTask === ticket)?.title
  return title ? `${ticket} ${title}` : undefined
}

const isShownAsChange = (part: Part, run: Run, settings: Settings): boolean => {
  const isAsking = openQuestions(run).some(question => question.part === part.pr)
  const needsOwnRow = isAsking || part.lane?.state === 'stopped' || reviewActions(part, settings).length > 0
  return !needsOwnRow && changeAddress(settings, part.lane?.prUrl) !== undefined
}

const answerActions = (part: Part, run: Run): Action[] => {
  const question = openQuestions(run).find(candidate => candidate.part === part.pr)
  if (!question) return []

  return question.choices.map(({ label }) => ({
    label,
    command: 'answer-question',
    address: runAddress(run.key),
    input: { question: question.id, answer: label },
    ...(label === MERGE ? { confirm: question.text } : {}),
  }))
}

const REVIEWABLE: readonly string[] = ['building', 'review', 'changes', 'stopped']

const reviewActions = ({ lane }: Part, settings: Settings): Action[] => {
  const isOpenToRead = REVIEWABLE.includes(lane?.state ?? '')
  if (!isOpenToRead || !lane?.worktree || !existsSync(lane.worktree)) return []
  return [{ label: 'Review', icon: 'eye', open: folderAddress(settings, lane.worktree) }]
}

const laneRow = (part: Part, parts: Part[], run: Run, settings: Settings, quiet?: Look): Row => {
  const look = quiet ?? lookOf(stateOf(part, parts))
  const url = part.lane?.prUrl
  const note = part.lane?.finding?.summary ?? part.row?.hold
  const rules = part.row?.rules ?? []
  const isBuilding = part.lane?.state === 'building' && rules.length > 0
  const counts = isBuilding ? [{ text: `${part.lane?.rules?.done.length ?? 0} of ${rules.length} rules` }] : undefined

  const actions = [...reviewActions(part, settings), ...answerActions(part, run)]

  return {
    label: nameOf(part, run.key),
    ...look,
    ...(url ? { url } : {}),
    ...(note ? { note } : {}),
    ...(counts ? { counts } : {}),
    ...(actions.length > 0 ? { actions } : {}),
  }
}

const criterionLook = (result: string | undefined, waitsForYou: boolean): Look => {
  if (result === 'passed') return { state: 'Passed', icon: 'done', tone: 'good' }
  if (result === 'failed') return { state: 'Failed', icon: 'fail', tone: 'bad' }
  if (waitsForYou) return { state: 'Needs your check', icon: 'you', tone: 'attention' }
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

const runOfTicket = (runs: Run[], ticket: string): Run | undefined =>
  runs.find(run => run.key === ticket) ?? runs.find(run => subTasksOf(run.record).includes(ticket))

export const rowsOf = (run: Run, ticket: string, settings: Settings, quiet = new Map<string, Look>()): Row[] => {
  const { key, record } = run
  const isParent = key === ticket
  const parts = partsOf(record)
  const shownParts = parts.filter(part => part.subTask === ticket && !isShownAsChange(part, run, settings))
  const laneRows = shownParts.map(part => laneRow(part, parts, run, settings, quiet.get(part.pr)))

  const gaps = isParent ? Object.values(record.gaps ?? {}).filter(gap => gap.state === 'planning') : []
  const gapRows = gaps.map(gap => ({ label: 'Planning a missing part', icon: 'progress', note: gap.gap }))

  const criteria = (record.plan?.done ?? []).flatMap((criterion, index): Row[] => {
    const isOwn = criterion.subTask ? criterion.subTask === ticket : isParent
    if (!isOwn) return []

    const isReady = criterion.subTask ? isLive(record, ticket, settings) : isEveryLive(record, settings)
    return [criterionRow(criterion, record.verify?.[String(index)], isReady)]
  })

  const criteriaRows = criteria.length > 0 ? [criteriaRow(criteria)] : []
  return [...gapRows, ...laneRows, ...criteriaRows]
}
