import type { ForgeReport, LensState } from '../../types'
import { isObject, isString } from './guards'

export const CONDUCTOR = 'conductor'
export const FEED_LIMIT = 50

export const KINDS = ['planning', 'started', 'progress', 'finding', 'review', 'raised',
  'comment', 'ci', 'merge-ready', 'merged', 'restacked', 'delivered'] as const satisfies readonly ForgeReport['kind'][]
export const STATES = ['pending', 'building', 'queue', 'waits', 'stopped', 'review', 'call',
  'open', 'ci', 'passed', 'failed', 'changes', 'fixed', 'approved',
  'merged', 'rebased', 'done', 'confirmed'] as const satisfies readonly NonNullable<ForgeReport['state']>[]

export const EMPTY: LensState = { lanes: {}, feed: [], needsYou: [] }

const isPair = (value: unknown) => Array.isArray(value) && value.length === 2 && value.every(isString)
const listOf = <T>(value: unknown, ok: (item: unknown) => boolean) =>
  Array.isArray(value) && value.every(ok) ? (value as T[]) : undefined

export const clean = (report: ForgeReport): ForgeReport => {
  const record = report as Record<string, unknown>
  const pullRequest = record.pr
  const okPr = isObject(pullRequest) && typeof pullRequest.number === 'number' && isString(pullRequest.base)
  return {
    ticket: report.ticket,
    kind: report.kind,
    needsYou: report.needsYou,
    title: report.title,
    line: report.line,
    lane: isString(record.lane) && record.lane !== '' ? record.lane : undefined,
    ask: isString(record.ask) ? record.ask : undefined,
    step: isString(record.step) ? record.step : undefined,
    session: isString(record.session) && record.session !== '' ? record.session : undefined,
    template: isString(record.template) ? record.template : undefined,
    fill: isObject(record.fill) ? record.fill : undefined,
    state: (STATES as readonly unknown[]).includes(record.state) ? report.state : undefined,
    facts: listOf(record.facts, isPair),
    sections: listOf(record.sections, state => isObject(state) && isString(state.label) && !!listOf(state.items, isString)),
    evidence: listOf(record.evidence, event => isObject(event) && isString(event.label) && isString(event.text)),
    choices: listOf(record.choices, cell => isObject(cell) && isString(cell.label) && isString(cell.then)),
    pr: okPr ? {
      number: pullRequest.number as number,
      base: pullRequest.base as string,
      checks: Array.isArray(pullRequest.checks) && pullRequest.checks.length === 2 && pullRequest.checks.every(count => typeof count === 'number')
        ? (pullRequest.checks as [number, number]) : undefined,
      approvals: typeof pullRequest.approvals === 'number' ? pullRequest.approvals : undefined,
      fixed: typeof pullRequest.fixed === 'number' ? pullRequest.fixed : undefined,
    } : undefined,
  }
}

const STAGE_LIMIT = 3
const stageOf = (report: ForgeReport) => report.step || report.title

const upsertStage = (stages: ForgeReport[], report: ForgeReport): ForgeReport[] => {
  const at = stages.findIndex(reportItem => stageOf(reportItem) === stageOf(report))
  if (at >= 0) return stages.map((reportItem, index) => (index === at ? report : reportItem))
  return [...stages, report].slice(0, STAGE_LIMIT)
}

export const accepts = (state: LensState, report: ForgeReport): boolean =>
  !report.lane || !state.ticket || state.ticket === report.ticket

export const apply = (previous: LensState, input: ForgeReport): LensState => {
  const report = clean(input)
  if (!accepts(previous, report)) return previous
  const state = previous.ticket && previous.ticket !== report.ticket ? { ...EMPTY, ticket: report.ticket } : previous
  const key = report.lane ?? CONDUCTOR
  const waits = report.needsYou
    ? (state.needsYou.includes(key) ? state.needsYou : [...state.needsYou, key])
    : state.needsYou.filter(keyItem => keyItem !== key)
  const delivered = !report.lane && report.kind === 'delivered'
  return {
    ticket: report.ticket,
    title: !report.lane && report.kind === 'started' && report.title ? report.title : state.title,
    planning: report.kind === 'planning' && !report.lane ? upsertStage(state.planning ?? [], report) : state.planning,
    conductor: report.lane ? state.conductor : report,
    lanes: report.lane ? { ...state.lanes, [report.lane]: report } : state.lanes,
    feed: [...state.feed, report].slice(-FEED_LIMIT),
    needsYou: delivered ? [] : waits,
    delivered: delivered ? true : state.delivered,
  }
}

export const counts = (state: LensState) => {
  const lanes = Object.values(state.lanes)
  return {
    merged: lanes.filter(report => report.state === 'merged').length,
    total: lanes.length,
    building: lanes.filter(report => report.state === 'building').length,
    needsYou: state.needsYou.length,
  }
}
