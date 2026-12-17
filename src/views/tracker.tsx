import type { RenderElement } from 'claude-code'

import type { LensState } from '../../types'
import type { Ui } from './band'
import { type AvatarReview, type FlowStep, ICON_META, type MarkState, type ShapeName } from '../kit'
import { glyph, type IconName, KIT_ROLE, kitOf, roleColor } from './roles'

export { kitOf }
import { type Chip } from './deploy'
import { groupReviews, type Node, ticketTree } from './nodes'
import { withBreakPoints } from './text'
import { type Signal, waitingOn } from '../adapters/github/parse'
import { type View } from '../state/tree'

const TYPE_ROLE: Partial<Record<IconName, 'danger' | 'success' | 'info'>> = { bug: 'danger', story: 'success', task: 'info' }

type Flat = { node: Node; last: boolean[]; open: boolean }

const isOpen = (node: Node, folds: Record<string, boolean>): boolean => folds[node.key] ?? node.fold?.open ?? true

const flatten = (node: Node, folds: Record<string, boolean>, last: boolean[] = []): Flat[] => {
  const open = isOpen(node, folds)
  const self: Flat = { node, last, open }
  if (!open) return [self]
  return [self, ...node.children.flatMap((child, index) => flatten(child, folds, [...last, index === node.children.length - 1]))]
}

const signalLine = (nodeKey: string, signal: Signal, ui: Ui): RenderElement => {
  const { Box, Text } = ui.t
  const desktop = ui.surface !== 'terminal' && !!ui.t.Svg
  const status = waitingOn(signal)
  return (
    <Box key={`signal:${nodeKey}`} flexDirection="row" flexWrap="wrap" columnGap={1} alignItems="center">
      {status && (signal.state === 'closed' && desktop
        ? kitOf(ui).Tag({ id: `closed:${nodeKey}`, text: status[0], tone: 'danger' })
        : <Text color={roleColor(ui, status[1])} weight="medium">{withBreakPoints(status[0])}</Text>)}
      {signal.files > 0 && <Text dimColor>{`${signal.files} file${signal.files === 1 ? '' : 's'}`}</Text>}
      {signal.files > 0 && <Text color={roleColor(ui, 'done')}>{`+${signal.additions}`}</Text>}
      {signal.files > 0 && <Text color={roleColor(ui, 'failed')}>{`−${signal.deletions}`}</Text>}
    </Box>
  )
}

const CHIP_ICON: Record<Chip['state'], IconName> = { done: 'done', running: 'progress', queued: 'queue', failed: 'fail', waiting: 'you', pending: 'pending' }

const deployLine = (nodeKey: string, deploy: NonNullable<Node['deploy']>, ui: Ui, open: (command: string[]) => unknown): RenderElement[] => {
  const { Box, Text, Link } = ui.t
  const kit = kitOf(ui)
  const chips = (
    <Box key={`deploy:${nodeKey}`} flexDirection="row" flexWrap="wrap" columnGap={1}>
      {deploy.chips.map(chip => (
        <Box key={`dep:${nodeKey}:${chip.env}`} flexDirection="row" columnGap={1} alignItems="center">
          {glyph(CHIP_ICON[chip.state], ui.surface, ui.t)}
          {!chip.url ? <Text dimColor={chip.state === 'pending'} color={chip.state === 'waiting' ? roleColor(ui, 'you') : undefined}>{chip.label}</Text>
            : kit.can.draw && Link ? <Link href={chip.url}>{chip.label}</Link>
            : kit.Pressable({ id: `link:dep:${nodeKey}:${chip.env}`, label: chip.label, onPress: () => open(['open', chip.url!]) })}
        </Box>
      ))}
    </Box>
  )
  const waiting = deploy.chips.some(chip => chip.state === 'waiting')
  return [
    ...(deploy.chips.length ? [chips] : []),
    ...(deploy.note || deploy.action ? [
      <Box key={`deploy-note:${nodeKey}`} flexDirection="row" flexWrap="wrap" columnGap={1}>
        <Text color={waiting ? roleColor(ui, 'you') : undefined} dimColor={!waiting}>{deploy.note}</Text>
        {deploy.action && (kit.can.draw && Link ? <Link href={deploy.action.url}>{deploy.action.label}</Link>
          : kit.Pressable({ id: `link:token:${nodeKey}`, label: deploy.action.label, onPress: () => open(['open', deploy.action!.url]) }))}
      </Box>] : []),
  ]
}

const MARK_STATE: Record<Chip['state'], MarkState> = { done: 'running', running: 'optional', queued: 'unknown', failed: 'failing', waiting: 'degraded', pending: 'unknown' }
const FLOW_WORD: Record<Chip['state'], string> = { done: 'passed', running: 'running', queued: 'queued', failed: 'failed', waiting: 'waiting for you', pending: 'not started' }

const stepShape = (name: string): ShapeName => {
  const words = name.toLowerCase()
  return words.includes('deploy') ? 'service' : words.includes('container') ? 'pod-or-container' : 'workflow'
}

const pipelineFlow = (nodeKey: string, chips: Chip[], ui: Ui): RenderElement => {
  const steps: FlowStep[] = chips.map((chip, index) => ({
    id: chip.env, shape: stepShape(chip.label), label: chip.label, state: MARK_STATE[chip.state],
    alt: `${chip.label}, ${FLOW_WORD[chip.state]}`,
    ...(index < chips.length - 1 ? { link: chips[index + 1]!.state === 'failed' ? 'failing' as const : 'call' as const } : {}),
  }))
  return kitOf(ui).Flow({ id: `pipeline:${nodeKey}`, steps })
}

const detailOf = (node: Node, ui: Ui, open: (command: string[]) => unknown): RenderElement | undefined => {
  const { Box, Text } = ui.t
  const soft = (text: string) => (ui.surface !== 'terminal' ? withBreakPoints(text) : text)
  const parts = [
    ...(node.steps ?? []).map((step, stepIndex) => (
      <Text key={`step:${node.key}:${stepIndex}`} dimColor>
        {step.keyword && <Text weight="bold">{step.keyword}</Text>}
        {step.keyword ? ` ${soft(step.text)}` : soft(step.text)}
      </Text>
    )),
    ...(node.note ? node.note.split('\n').map((noteLine, noteIndex) => <Text key={`note:${node.key}:${noteIndex}`} dimColor>{soft(noteLine)}</Text>) : []),
    ...(node.signal ? [signalLine(node.key, node.signal, ui)] : []),
    ...(node.deploy ? deployLine(node.key, node.deploy, ui, open) : []),
    ...(node.pipeline ? [pipelineFlow(node.key, node.pipeline, ui)] : []),
  ]
  return parts.length > 0 ? <Box key={`detail:${node.key}`} flexDirection="column">{parts}</Box> : undefined
}

const leadOf = (node: Node, depth: number, ui: Ui, open: (command: string[]) => unknown): RenderElement => {
  const { Box, Text } = ui.t
  const kit = kitOf(ui)
  const icon = node.avatar && kit.can.draw ? kit.Avatar({ id: `who:${node.key}`, login: node.avatar.login, review: node.avatar.review as AvatarReview }) : glyph(kit.can.draw && node.kind ? node.kind : node.icon, ui.surface, ui.t, node.role)
  const editorTarget = node.action?.icon !== 'refresh' ? node.action?.target : undefined
  const opener = node.review ?? (editorTarget && { label: node.action!.label, target: editorTarget })
  if (kit.can.draw) {
    return (
      <Box key={`lead:${node.key}`} flexDirection="row" columnGap={1} flexShrink={0} alignItems="center">
        {icon}
        {node.review && kit.IconButton({ id: `open:${node.key}`, icon: 'review', alt: node.review.label, role: 'warning', onPress: () => open(node.review!.target) })}
      </Box>
    )
  }
  return (
    <Box key={`lead:${node.key}`} flexDirection="row" flexShrink={0}>
      {depth > 0 ? <Text><Text color={roleColor(ui, 'muted')}>[</Text>{icon}<Text color={roleColor(ui, 'muted')}>]</Text></Text> : icon}
      {opener && <Text> </Text>}
      {opener && <kit.Button key={`open:${node.key}`} plain label={opener.label} onPress={() => open(opener.target)}><Text color={roleColor(ui, 'progress')} underline>‹›</Text></kit.Button>}
    </Box>
  )
}

const line = (row: Flat, ui: Ui, open: (command: string[]) => unknown, toggle: (key: string, open: boolean) => unknown): RenderElement => {
  const { node } = row
  const kit = kitOf(ui)
  const depth = row.last.length
  const title = kit.can.draw ? withBreakPoints(node.title) : node.title
  const href = node.ref?.href ?? undefined
  const action = kit.can.draw || node.action?.icon === 'refresh' || !node.action?.target ? node.action : undefined
  return kit.TreeRow({
    id: `row:${node.key}`, depth, last: row.last, selected: false, base: depth === 0 && node.children.length > 0, compact: true,
    reserve: { meta: !!node.meta, slot: false, ...(depth === 0 && !node.fold ? { chevron: false } : {}) },
    name: node.ref && !href ? `${node.ref.text} ${title}` : title,
    ...(node.ref && href ? { ref: { text: node.ref.text, href, onOpen: (url: string) => open(['open', url]), ...(node.type && TYPE_ROLE[node.type] ? { role: TYPE_ROLE[node.type] } : {}) } } : {}),
    ...(node.count ? { count: node.count } : {}),
    ...(node.meta ? { meta: node.meta } : {}),
    ...(node.counts?.length ? {
      counts: node.counts.map(count => ({
        icon: count.icon, role: count.role ? KIT_ROLE[count.role] : ICON_META[count.icon]?.role ?? 'muted', text: count.text, alt: count.label, glyph: ICON_META[count.icon]?.glyph ?? '',
      })),
    } : {}),
    leading: leadOf(node, depth, ui, open),
    detail: detailOf(node, ui, open),
    ...(node.fold && node.children.length > 0 ? { chevron: { open: row.open, onToggle: () => toggle(node.key, row.open) } } : {}),
    ...(action ? {
      reveal: {
        pinned: action.always,
        children: kit.IconButton({
          id: `${action.icon ?? 'editor'}:${node.key}`, icon: action.icon ?? 'open-in-editor', alt: action.label,
          role: action.always && action.icon !== 'refresh' ? 'warning' : 'muted',
          onPress: () => (action.press ? action.press() : action.target && open(action.target)),
        }),
      },
    } : {}),
  })
}

export type TrackerOptions = {
  editor?: string; signals?: Record<string, Signal>; open?: (command: string[]) => unknown; refresh?: () => unknown
  folds?: Record<string, boolean>; toggle?: (key: string, open: boolean) => unknown
}

export const treeOf = (roots: Node[], ui: Ui, opts: TrackerOptions = {}): RenderElement => {
  const { Box } = ui.t
  const rows = roots.flatMap(root => flatten(groupReviews(root), opts.folds ?? {}))
  const toggle = opts.toggle ?? (() => undefined)
  return (
    <Box flexDirection="column" rowGap={0}>
      {rows.map(row => line(row, ui, opts.open ?? (() => undefined), toggle))}
    </Box>
  )
}

export const tracker = (state: LensState, view: View, ui: Ui, opts: TrackerOptions = {}): RenderElement =>
  treeOf([ticketTree(state, view, opts.editor, opts.signals, opts.refresh)], ui, opts)
