import type { Fact } from '../adapters/adapter'
import type { StateReader, States } from './vendor-states'
import type { ForgeReport, Lane, LensState, Registry, TestRuns, TrackedItem } from '../../types'
import { prUrl, ticketUrl } from '../views/links'
import { NEEDS_YOU, prsOf } from './registry'
import { STATES } from './report'

type State = NonNullable<ForgeReport['state']>

export type View = {
  key: string; registry: Registry; remote?: string | null; place?: string
  facts?: Record<string, Record<string, Fact>>
  tests?: TestRuns
  states?: States
  jira?: Record<string, TrackedItem>
}

export type PullRequest = {
  pr: string
  lane?: string
  state: State
  dropped: boolean
  needsYou: boolean
  branch?: string
  base?: string
  number?: number
  url?: string | null
  report?: ForgeReport
}

export type WorkItem = {
  key: string; title?: string; url: string | null; prs: PullRequest[]; merged: number; total: number
  manual?: { status?: string }
}

const AT_REVIEW = new Set(['review', 'call', 'open', 'ci', 'passed', 'failed', 'changes', 'fixed', 'approved', 'merged'])

export const stateOf = (lane: Lane | undefined, lanes: Lane[]): State => {
  if (!lane) return 'pending'
  if (lane.state === 'dropped') return 'stopped'
  if (lane.state === 'pending') {
    const bases = (lane.dependsOn ?? []).map(id => lanes.find(lane => lane.id === id))
    return bases.some(second => !second || !AT_REVIEW.has(second.state)) ? 'waits' : 'queue'
  }
  return (STATES as readonly string[]).includes(lane.state) ? lane.state as State : 'building'
}

export const workItems = (view: View, lens: LensState): WorkItem[] => {
  const { registry, remote } = view
  const titles = new Map((registry.plan?.prs ?? []).map(planRow => [planRow.subTask, planRow.title]))
  const trackerUrl = registry.plan?.trackerUrl
  const subs = new Map<string, WorkItem>()
  for (const { pr, subTask, lane } of prsOf(registry)) {
    const key = lane ? `${lane.id} · ${lane.pr}` : undefined
    const report = key ? lens.lanes[key] : undefined
    const number = report?.pr?.number ?? lane?.prNumber ?? undefined
    const node: PullRequest = {
      pr,
      lane: key,
      state: stateOf(lane, registry.lanes),
      dropped: lane?.state === 'dropped',
      needsYou: !!lane && (NEEDS_YOU.has(lane.state)
        || (lens.needsYou.includes(key!) && (!report?.state || report.state === stateOf(lane, registry.lanes)))),
      branch: lane?.branch,
      base: report?.pr?.base ?? lane?.base,
      number,
      url: lane?.prUrl ?? (number && (!lane?.repo || lane.repo === view.place) ? prUrl(remote, number) : null),
      report,
    }
    const sub = subs.get(subTask)
      ?? { key: subTask, title: titles.get(subTask), url: ticketUrl(trackerUrl, subTask), prs: [], merged: 0, total: 0 }
    sub.prs.push(node)
    if (!node.dropped) sub.total += 1
    if (node.state === 'merged') sub.merged += 1
    subs.set(subTask, sub)
  }
  for (const task of registry.plan?.tasks ?? []) {
    if (subs.has(task.key)) continue
    subs.set(task.key, { key: task.key, title: task.title, url: ticketUrl(trackerUrl, task.key), prs: [], merged: 0, total: 0, manual: { status: task.status } })
  }
  return [...subs.values()]
}

export const finishedWithoutPr = (item: WorkItem, read: StateReader): boolean => !!item.manual && read('jira', 'status', item.manual.status) === 'done'
