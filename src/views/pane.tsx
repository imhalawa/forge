import type { RenderElement } from 'claude-code'

import type { ForgeReport, LensState } from '../../types'
import { ACCENT, calls, type Ui } from './band'
import { runIcon } from './roles'
import { counts } from '../state/report'
import { kitOf, tracker, treeOf } from './tracker'
import { trackedTree } from './nodes'
import type { Tracking } from '../adapters/tracking'
import type { View } from '../state/tree'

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

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
const fact = (r: ForgeReport, label: string) => r.facts?.find(([l]) => l === label)?.[1]

export const signals = (r: ForgeReport): string => {
  const pr = r.pr
  const base = pr?.base ?? fact(r, 'base')
  return [
    base && `base ${base}`,
    pr && `#${pr.number}`,
    pr?.checks && `${pr.checks[0]}/${pr.checks[1]}`,
    pr?.approvals !== undefined && plural(pr.approvals, 'approval'),
    pr?.fixed ? plural(pr.fixed, 'comment fixed', 'comments fixed') : undefined,
    r.step,
    r.session && `session ${r.session}`,
  ].filter(Boolean).join(', ')
}

const head = (state: LensState): string => {
  const c = counts(state)
  return [
    c.total > 0 && `${c.merged} of ${c.total} merged`,
    c.building > 0 && `${c.building} building`,
    c.needsYou > 0 && `${c.needsYou} needs you`,
    state.delivered && 'delivered',
  ].filter(Boolean).join(', ')
}

type Row = { key: string; name: string; word: string; state: State; needsYou: boolean; branch?: string; signals?: string }

const laneRow = (r: ForgeReport): Row => {
  const state = r.state ?? 'pending'
  const sig = signals(r)
  return {
    key: r.lane ?? '', name: r.lane ?? '', word: WORDS[state], state, needsYou: r.needsYou,
    branch: fact(r, 'branch'), signals: sig || undefined,
  }
}

const stageRow = (r: ForgeReport): Row => {
  const state = r.state ?? 'pending'
  const name = r.step ?? r.title
  return { key: name, name, word: state === 'pending' ? 'next' : WORDS[state], state, needsYou: r.needsYou }
}

const row = (r: Row, ui: Ui): RenderElement => {
  const { Box, Text } = ui.t
  const frame = r.needsYou
    ? { borderStyle: 'round', borderColor: ACCENT, paddingX: 1, paddingY: 0 }
    : { paddingX: 2 }
  return (
    <Box key={`row:${r.key}`} flexDirection="column" {...frame}>
      <Box flexDirection="row" gap={1}>
        {runIcon(r.state, ui)}
        <Text>{r.name}</Text>
        <Text>{r.word}</Text>
      </Box>
      {r.branch && <Text>{r.branch}</Text>}
      {r.signals && <Text dimColor>{r.signals}</Text>}
    </Box>
  )
}

const now = (state: LensState, ui: Ui): RenderElement | null => {
  const { Box, Text } = ui.t
  const list = calls(state)
  if (list.length === 0) return null
  return (
    <Box key="now" flexDirection="column" borderStyle="round" borderColor={ACCENT} paddingX={1} paddingY={0}>
      {list.map((c, i) => (
        <Box key={`call:${c.key}`} flexDirection="row" gap={1}>
          <Text>{c.ask}</Text>
        </Box>
      ))}
    </Box>
  )
}

const storeProblem = (error: string) =>
  `Forge cannot read its store: ${error}${error.toLowerCase().includes('no connected mcp tool') ? ' The forge server in this session is older than the plugin: start a new session.' : ''}`

export type Tracked = { roots: string[]; tracking: Tracking; main?: string; choose?: (key: string) => unknown }

export const trackedRoots = (scores: Record<string, number>, main: string | undefined, tracking: Tracking, except?: string): string[] => {
  const mentioned = Object.entries(scores).sort(([, first], [, second]) => second - first).map(([key]) => key)
  const ordered = main ? [main, ...mentioned.filter(key => key !== main)] : mentioned
  const underAnother = (key: string): boolean => {
    const parent = tracking.items[key]?.parent
    return !!parent && (ordered.includes(parent) || underAnother(parent))
  }
  return ordered.filter(key => key !== except && !underAnother(key))
}

const chooser = (tracked: Tracked, ui: Ui): RenderElement | null =>
  tracked.roots.length < 2 || !tracked.choose ? null : kitOf(ui).Chips({
    id: 'tracked',
    chips: tracked.roots.map(key => ({ id: `tracked:${key}`, label: key, active: key === tracked.main, onToggle: () => tracked.choose!(key) })),
  })

const trackedNodes = (tracked: Tracked, foldFirst: boolean) =>
  tracked.roots.map((key, index) => ({ ...trackedTree(key, tracked.tracking), ...(foldFirst || index > 0 ? { fold: { open: false } } : {}) }))

export const pane = (state: LensState, ui: Ui, view?: View, opts?: Parameters<typeof tracker>[3] & { storeError?: string; tracked?: Tracked }): RenderElement => {
  const { Box, Text } = ui.t
  const tracked = opts?.tracked
  if (view && (view.registry.plan?.prs.length || view.registry.lanes.length)) {
    const others = tracked ? trackedNodes({ ...tracked, roots: tracked.roots.filter(key => key !== view.key) }, true) : []
    return others.length === 0 ? tracker(state, view, ui, opts)
      : <Box flexDirection="column" gap={1}>{tracker(state, view, ui, opts)}{treeOf(others, ui, opts)}</Box>
  }
  if (!state.ticket && tracked && tracked.roots.length > 0) {
    return <Box flexDirection="column" gap={1}>{chooser(tracked, ui)}{treeOf(trackedNodes(tracked, false), ui, opts)}</Box>
  }
  if (!state.ticket) return <Box flexDirection="column"><Text dimColor>No forge run in this session</Text>{opts?.storeError ? <Text color="red">{storeProblem(opts.storeError)}</Text> : null}</Box>
  const lanes = Object.values(state.lanes)
  const rows = lanes.length > 0 ? lanes.map(laneRow) : (state.planning ?? []).map(stageRow)
  return (
    <Box flexDirection="column" gap={1}>
      <Box flexDirection="column">
        <Box flexDirection="row" gap={1}><Text bold>{state.ticket}</Text>{state.title ? <Text bold>{state.title}</Text> : null}</Box>
        {head(state) ? <Text dimColor>{head(state)}</Text> : null}
      </Box>
      {opts?.storeError ? <Text color="red">{storeProblem(opts.storeError)}</Text> : null}
      {now(state, ui)}
      <Box flexDirection="column" gap={1}>
        {rows.map(r => row(r, ui))}
      </Box>
    </Box>
  )
}
