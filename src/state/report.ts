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

const isPair = (v: unknown) => Array.isArray(v) && v.length === 2 && v.every(isString)
const listOf = <T>(v: unknown, ok: (x: unknown) => boolean) =>
  Array.isArray(v) && v.every(ok) ? (v as T[]) : undefined

export const clean = (r: ForgeReport): ForgeReport => {
  const x = r as Record<string, unknown>
  const pr = x.pr
  const okPr = isObject(pr) && typeof pr.number === 'number' && isString(pr.base)
  return {
    ticket: r.ticket,
    kind: r.kind,
    needsYou: r.needsYou,
    title: r.title,
    line: r.line,
    lane: isString(x.lane) && x.lane !== '' ? x.lane : undefined,
    ask: isString(x.ask) ? x.ask : undefined,
    step: isString(x.step) ? x.step : undefined,
    session: isString(x.session) && x.session !== '' ? x.session : undefined,
    template: isString(x.template) ? x.template : undefined,
    fill: isObject(x.fill) ? x.fill : undefined,
    state: (STATES as readonly unknown[]).includes(x.state) ? r.state : undefined,
    facts: listOf(x.facts, isPair),
    sections: listOf(x.sections, s => isObject(s) && isString(s.label) && !!listOf(s.items, isString)),
    evidence: listOf(x.evidence, e => isObject(e) && isString(e.label) && isString(e.text)),
    choices: listOf(x.choices, c => isObject(c) && isString(c.label) && isString(c.then)),
    pr: okPr ? {
      number: pr.number as number,
      base: pr.base as string,
      checks: Array.isArray(pr.checks) && pr.checks.length === 2 && pr.checks.every(n => typeof n === 'number')
        ? (pr.checks as [number, number]) : undefined,
      approvals: typeof pr.approvals === 'number' ? pr.approvals : undefined,
      fixed: typeof pr.fixed === 'number' ? pr.fixed : undefined,
    } : undefined,
  }
}

const STAGE_LIMIT = 3
const stageOf = (r: ForgeReport) => r.step || r.title

const upsertStage = (stages: ForgeReport[], r: ForgeReport): ForgeReport[] => {
  const at = stages.findIndex(s => stageOf(s) === stageOf(r))
  if (at >= 0) return stages.map((s, i) => (i === at ? r : s))
  return [...stages, r].slice(0, STAGE_LIMIT)
}

export const accepts = (state: LensState, r: ForgeReport): boolean =>
  !r.lane || !state.ticket || state.ticket === r.ticket

export const apply = (prev: LensState, input: ForgeReport): LensState => {
  const r = clean(input)
  if (!accepts(prev, r)) return prev
  const state = prev.ticket && prev.ticket !== r.ticket ? { ...EMPTY, ticket: r.ticket } : prev
  const key = r.lane ?? CONDUCTOR
  const waits = r.needsYou
    ? (state.needsYou.includes(key) ? state.needsYou : [...state.needsYou, key])
    : state.needsYou.filter(k => k !== key)
  const delivered = !r.lane && r.kind === 'delivered'
  return {
    ticket: r.ticket,
    title: !r.lane && r.kind === 'started' && r.title ? r.title : state.title,
    planning: r.kind === 'planning' && !r.lane ? upsertStage(state.planning ?? [], r) : state.planning,
    conductor: r.lane ? state.conductor : r,
    lanes: r.lane ? { ...state.lanes, [r.lane]: r } : state.lanes,
    feed: [...state.feed, r].slice(-FEED_LIMIT),
    needsYou: delivered ? [] : waits,
    delivered: delivered ? true : state.delivered,
  }
}

export const counts = (state: LensState) => {
  const lanes = Object.values(state.lanes)
  return {
    merged: lanes.filter(l => l.state === 'merged').length,
    total: lanes.length,
    building: lanes.filter(l => l.state === 'building').length,
    needsYou: state.needsYou.length,
  }
}
