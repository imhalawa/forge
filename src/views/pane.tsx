import type { RenderElement } from 'claude-code'

import type { ForgeReport, LensState } from '../../types'
import { ACCENT, calls, type Ui } from './band'
import { runIcon } from './roles'
import { counts } from '../state/report'
import { tracker, treeOf } from './tracker'
import { ticketTree, trackedTree } from './nodes'
import type { Tracking } from '../adapters/tracking'
import type { View } from '../state/tree'
import { plural } from './text'

export const PANE = 'forge'

type State = NonNullable<ForgeReport['state']>

export const WORDS: Record<State, string> = {
  pending: 'Not started',
  building: 'Building',
  queue: 'In queue',
  waits: 'Waits on base',
  stopped: 'Stopped: something new',
  review: 'Your review',
  call: 'Your call',
  open: 'PR open',
  ci: 'Checks running',
  passed: 'Checks passed',
  failed: 'Check failed',
  changes: 'Changes requested',
  fixed: 'Comment fixed',
  approved: 'Approved',
  merged: 'Merged',
  rebased: 'Rebased',
  done: 'Delivered',
  confirmed: 'Confirmed',
}

const fact = (report: ForgeReport, label: string) => report.facts?.find(([lane]) => lane === label)?.[1]

export const signalSummary = (report: ForgeReport): string => {
  const pullRequest = report.pr
  const base = pullRequest?.base ?? fact(report, 'base')
  return [
    base && `base ${base}`,
    pullRequest && `#${pullRequest.number}`,
    pullRequest?.checks && `${pullRequest.checks[0]}/${pullRequest.checks[1]}`,
    pullRequest?.approvals !== undefined && plural(pullRequest.approvals, 'approval'),
    pullRequest?.fixed ? plural(pullRequest.fixed, 'comment fixed', 'comments fixed') : undefined,
    report.step,
    report.session && `session ${report.session}`,
  ].filter(Boolean).join(', ')
}

const head = (state: LensState): string => {
  const cell = counts(state)
  return [
    cell.total > 0 && `${cell.merged} of ${cell.total} merged`,
    cell.building > 0 && `${cell.building} building`,
    cell.needsYou > 0 && `${cell.needsYou} needs you`,
    state.delivered && 'delivered',
  ].filter(Boolean).join(', ')
}

type Row = { key: string; name: string; word: string; state: State; needsYou: boolean; branch?: string; signals?: string }

const laneRow = (report: ForgeReport): Row => {
  const state = report.state ?? 'pending'
  const signalText = signalSummary(report)
  return {
    key: report.lane ?? '', name: report.lane ?? '', word: WORDS[state], state, needsYou: report.needsYou,
    branch: fact(report, 'branch'), signals: signalText || undefined,
  }
}

const planningRow = (report: ForgeReport): Row => {
  const state = report.state ?? 'pending'
  const name = report.step ?? report.title
  return { key: name, name, word: state === 'pending' ? 'next' : WORDS[state], state, needsYou: report.needsYou }
}

const row = (rowItem: Row, ui: Ui): RenderElement => {
  const { Box, Text } = ui.t
  const frame = rowItem.needsYou
    ? { borderStyle: 'round', borderColor: ACCENT, paddingX: 1, paddingY: 0 }
    : { paddingX: 2 }
  return (
    <Box key={`row:${rowItem.key}`} flexDirection="column" {...frame}>
      <Box flexDirection="row" gap={1}>
        {runIcon(rowItem.state, ui)}
        <Text>{rowItem.name}</Text>
        <Text>{rowItem.word}</Text>
      </Box>
      {rowItem.branch && <Text>{rowItem.branch}</Text>}
      {rowItem.signals && <Text dimColor>{rowItem.signals}</Text>}
    </Box>
  )
}

const now = (state: LensState, ui: Ui): RenderElement | null => {
  const { Box, Text } = ui.t
  const list = calls(state)
  if (list.length === 0) return null
  return (
    <Box key="now" flexDirection="column" borderStyle="round" borderColor={ACCENT} paddingX={1} paddingY={0}>
      {list.map((callItem, index) => (
        <Box key={`call:${callItem.key}`} flexDirection="row" gap={1}>
          <Text>{callItem.ask}</Text>
        </Box>
      ))}
    </Box>
  )
}

const ENGINE_MISSING_TOOL = 'no connected mcp tool'

const storeProblem = (error: string) =>
  `Forge cannot read its store: ${error}${error.toLowerCase().includes(ENGINE_MISSING_TOOL) ? ' The forge server in this session is older than the plugin: start a new session.' : ''}`

export type Tracked = { roots: string[]; tracking: Tracking; main?: string }

export const trackedRoots = (scores: Record<string, number>, main: string | undefined, tracking: Tracking, confirmed: string[] = Object.keys(scores)): string[] => {
  const mentioned = Object.entries(scores).filter(([key]) => confirmed.includes(key)).sort(([, first], [, second]) => second - first).map(([key]) => key)
  const ordered = main && confirmed.includes(main) ? [main, ...mentioned.filter(key => key !== main)] : mentioned
  const underAnother = (key: string): boolean => {
    const parent = tracking.items[key]?.parent
    return !!parent && (ordered.includes(parent) || underAnother(parent))
  }
  return ordered.filter(key => !underAnother(key))
}

const trackedNodes = (tracked: Tracked, foldFirst: boolean) =>
  tracked.roots.map((key, index) => ({ ...trackedTree(key, tracked.tracking), ...(foldFirst || index > 0 ? { fold: { open: false } } : {}) }))

export const pane = (state: LensState, ui: Ui, view?: View, options?: Parameters<typeof tracker>[3] & { storeError?: string; tracked?: Tracked }): RenderElement => {
  const { Box, Text } = ui.t
  const tracked = options?.tracked
  if (view && (view.registry.plan?.prs.length || view.registry.lanes.length)) {
    const inRun = new Set([view.key, ...(view.registry.plan?.prs ?? []).map(row => row.subTask), ...(view.registry.plan?.tasks ?? []).map(task => task.key), ...view.registry.lanes.map(lane => lane.subTask)])
    const others = tracked ? trackedNodes({ ...tracked, roots: tracked.roots.filter(key => !inRun.has(key)) }, true) : []
    return others.length === 0 ? tracker(state, view, ui, options)
      : treeOf([ticketTree(state, view, options?.editor, options?.signals, options?.refresh), ...others], ui, options)
  }
  const roots = tracked ? [...new Set([...(state.ticket ? [state.ticket] : []), ...tracked.roots])] : []
  if (tracked && roots.length > 0 && (!state.ticket || tracked.roots.length > 0)) {
    return treeOf(trackedNodes({ ...tracked, roots }, false), ui, options)
  }
  if (!state.ticket) return <Box flexDirection="column"><Text dimColor>No forge run in this session</Text>{options?.storeError ? <Text color="red">{storeProblem(options.storeError)}</Text> : null}</Box>
  const lanes = Object.values(state.lanes)
  const rows = lanes.length > 0 ? lanes.map(laneRow) : (state.planning ?? []).map(planningRow)
  return (
    <Box flexDirection="column" gap={1}>
      <Box flexDirection="column">
        <Box flexDirection="row" gap={1}><Text bold>{state.ticket}</Text>{state.title ? <Text bold>{state.title}</Text> : null}</Box>
        {head(state) ? <Text dimColor>{head(state)}</Text> : null}
      </Box>
      {options?.storeError ? <Text color="red">{storeProblem(options.storeError)}</Text> : null}
      {now(state, ui)}
      <Box flexDirection="column" gap={1}>
        {rows.map(rowItem => row(rowItem, ui))}
      </Box>
    </Box>
  )
}
