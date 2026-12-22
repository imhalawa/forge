import type { RenderElement } from 'claude-code'

import type { LensState } from '../../types'
import type { Ui } from './band'
import { type AvatarReview, ICON_META, NERD_ICONS } from '../kit'
import { glyph, type IconName, KIT_ROLE, kitOf, type Role, roleColor } from './roles'

export { kitOf }
import { type Chip } from './deploy'
import { groupReviews, type Node, ticketTree } from './nodes'
import { withBreakPoints } from './text'
import { type Signal, waitingOn } from '../adapters/github/parse'
import { isCopilot } from '../state/comments'
import { autoFixIcon, commentsTitle, countIcons, noteIcons, statusIcons, stepIcons } from './terminal-icons'
import { type View } from '../state/tree'
import { problemsOf } from '../state/json-schema'
import { TREE_SCHEMA } from './tree-schema'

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
    <Box key={`signal:${nodeKey}`} flexDirection="row" flexWrap="wrap" columnGap={ui.surface === 'terminal' ? 2 : 1} alignItems="center">
      {status && (signal.state === 'closed' && desktop
        ? kitOf(ui).Tag({ id: `closed:${nodeKey}`, text: status[0], tone: 'danger' })
        : <Text color={roleColor(ui, status[1])} weight="medium">{ui.surface === 'terminal' ? statusIcons(status[0]) : withBreakPoints(status[0])}</Text>)}
      {signal.files > 0 && <Text dimColor>{ui.surface === 'terminal' ? `${NERD_ICONS.file}  ${signal.files}` : `${signal.files} file${signal.files === 1 ? '' : 's'}`}</Text>}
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
        {deploy.note && <Text color={waiting ? roleColor(ui, 'you') : undefined} dimColor={!waiting}>{deploy.note}</Text>}
        {deploy.action && (kit.can.draw && Link ? <Link href={deploy.action.url}>{deploy.action.label}</Link>
          : kit.Pressable({ id: `link:token:${nodeKey}`, label: deploy.action.label, onPress: () => open(['open', deploy.action!.url]) }))}
      </Box>] : []),
  ]
}

const OPENER_COLUMNS = 3
const BRACKET_COLUMNS = 2
const NARROW_COLUMNS = 60
const COMMENTS_KEY = /:comments(:closed)?$/
const COMMENT_KEY = /:comment:\d+$/

const openerOf = (node: Node): Node['review'] => {
  const target = node.action?.target
  return node.review ?? (target && { label: node.action!.label, target })
}

const isNarrowTerminal = (ui: Ui): boolean => ui.surface === 'terminal' && (ui.columns ?? NARROW_COLUMNS) < NARROW_COLUMNS

const hasCommentBox = (node: Node, ui: Ui): boolean => ui.surface === 'terminal' && COMMENT_KEY.test(node.key) && !!node.ref?.href

const SEVERITY: Record<NonNullable<Node['severity']>, { label: string; role: Role }> = {
  high: { label: NERD_ICONS['severity-high'], role: 'failed' }, medium: { label: NERD_ICONS['severity-medium'], role: 'you' }, low: { label: NERD_ICONS['severity-low'], role: 'muted' },
}

export type CommentActions = {
  fix: (pullRequest: string, comment: string) => unknown
  reply: (comment: string) => unknown
  autoFix: (pullRequest: string) => unknown
  autoFixed: string[]
}

const commentBox = (node: Node, ui: Ui, comments: CommentActions | undefined): RenderElement => {
  const { Box, Text } = ui.t
  const kit = kitOf(ui)
  const login = node.avatar?.login || 'Unknown author'
  const href = node.ref!.href!
  const isOpen = node.icon === 'you'
  const severity = node.severity && SEVERITY[node.severity]
  return kit.Section({
    id: `comment-box:${node.key}`, title: login, avatar: login,
    ...(severity ? { trailing: <Text color={roleColor(ui, severity.role)}>{severity.label}</Text> } : {}),
    children: [
      kit.Divider({ id: `comment-rule:${node.key}`, direction: 'horizontal', tone: 'dim' }),
      <Text key={`comment-text:${node.key}`} dimColor={!isOpen}>
        {node.title.split(/`([^`]+)`/).map((part, index) => (index % 2 ? <Text key={`code:${index}`} color={roleColor(ui, 'progress')}>{part}</Text> : part))}
      </Text>,
      isOpen && comments && (
        <Box key={`comment-actions:${node.key}`} flexDirection="row" columnGap={1} paddingTop={1}>
          {kit.IconButton({ id: `fix:${node.key}`, icon: 'hammer', glyph: NERD_ICONS.fix, alt: 'Fix', onPress: () => comments.fix(href.split('#')[0]!, href) })}
          {!isCopilot(login) && kit.IconButton({ id: `reply:${node.key}`, icon: 'draft', glyph: NERD_ICONS.reply, alt: 'Reply', onPress: () => comments.reply(href) })}
        </Box>
      ),
    ],
  })
}

const detailOf = (node: Node, depth: number, ui: Ui, open: (command: string[]) => unknown, comments: CommentActions | undefined): RenderElement | undefined => {
  const { Box, Text } = ui.t
  const soft = (text: string) => (ui.surface !== 'terminal' ? withBreakPoints(text) : text)
  const parts = [
    ...(hasCommentBox(node, ui) ? [commentBox(node, ui, comments)] : []),
    ...(node.steps ?? []).map((step, stepIndex) => (
      <Text key={`step:${node.key}:${stepIndex}`} dimColor>
        {step.keyword && <Text weight="bold">{step.keyword}</Text>}
        {step.keyword ? ` ${soft(step.text)}` : soft(step.text)}
      </Text>
    )),
    ...(node.note ? node.note.split('\n').map((noteLine, noteIndex) => <Text key={`note:${node.key}:${noteIndex}`} dimColor>{ui.surface === 'terminal' ? noteIcons(noteLine) : soft(noteLine)}</Text>) : []),
    ...(node.signal ? [signalLine(node.key, node.signal, ui)] : []),
    ...(node.deploy ? deployLine(node.key, node.deploy, ui, open) : []),
  ]
  const underName = ui.surface === 'terminal' && depth > 0 ? BRACKET_COLUMNS + (openerOf(node) ? OPENER_COLUMNS : 0) : 0
  return parts.length > 0 ? <Box key={`detail:${node.key}`} flexDirection="column" {...(underName ? { paddingLeft: underName } : {})}>{parts}</Box> : undefined
}

const leadOf = (node: Node, depth: number, ui: Ui, open: (command: string[]) => unknown, review: TrackerOptions['review']): RenderElement => {
  const { Box, Text } = ui.t
  const kit = kitOf(ui)
  const icon = node.avatar && kit.can.draw ? kit.Avatar({ id: `who:${node.key}`, login: node.avatar.login, ...(node.avatar.review ? { review: node.avatar.review as AvatarReview } : {}), ...(node.avatar.picture ? { picture: node.avatar.picture } : {}) }) : glyph(kit.can.draw && node.kind ? node.kind : node.icon, ui.surface, ui.t, node.role)
  const opener = openerOf(node)
  if (kit.can.draw) {
    return (
      <Box key={`lead:${node.key}`} flexDirection="row" columnGap={1} flexShrink={0} alignItems="center">
        {icon}
        {node.review && kit.IconButton({ id: `open:${node.key}`, icon: 'review', alt: node.review.label, role: 'warning', onPress: () => (review && opener?.worktree ? review(opener.worktree, opener.target) : open(node.review!.target)) })}
      </Box>
    )
  }
  return (
    <Box key={`lead:${node.key}`} flexDirection="row" flexShrink={0}>
      <Text>{depth > 0 ? ' ' : ''}{icon} </Text>
      {opener && <Text> </Text>}
      {opener && <kit.Button key={`open:${node.key}`} plain label={opener.label} onPress={() => (review && opener.worktree ? review(opener.worktree, opener.target) : open(opener.target))}><Text color={roleColor(ui, 'progress')} underline>{NERD_ICONS.code}</Text></kit.Button>}
    </Box>
  )
}

const line = (row: Flat, ui: Ui, open: (command: string[]) => unknown, toggle: (key: string, open: boolean) => unknown, comments: CommentActions | undefined, review: TrackerOptions['review'], openApp: TrackerOptions['openApp']): RenderElement => {
  const { node } = row
  const kit = kitOf(ui)
  const depth = row.last.length
  const title = kit.can.draw ? withBreakPoints(node.title) : hasCommentBox(node, ui) ? '' : COMMENTS_KEY.test(node.key) ? commentsTitle(node.title) : node.title
  const href = node.ref?.href ?? undefined
  const count = depth === 0 && isNarrowTerminal(ui) ? undefined : kit.can.draw || !node.count ? node.count : node.kind ? stepIcons(node.count) : countIcons(node.count)
  const isAutoFixed = !!node.pullRequest && !!comments?.autoFixed.includes(node.pullRequest)
  const autoFixName = `Auto-fix ${isAutoFixed ? 'on' : 'off'}`
  const pressAutoFix = () => comments?.autoFix(node.pullRequest!)
  const action = kit.can.draw || !node.action?.target ? node.action : undefined
  return kit.TreeRow({
    id: `row:${node.key}`, depth, last: row.last, selected: false, base: depth === 0 && node.children.length > 0, compact: true,
    reserve: { meta: !!node.meta, slot: false, ...(depth === 0 && !node.fold ? { chevron: false } : {}) },
    name: node.ref && !href ? `${node.ref.text} ${title}` : title,
    ...(node.ref && href ? { ref: { text: node.ref.text, href, onOpen: (url: string) => open(['open', url]), ...(node.type && TYPE_ROLE[node.type] ? { role: TYPE_ROLE[node.type] } : {}) } } : {}),
    ...(count ? { count } : {}),
    ...(node.meta ? { meta: node.meta } : {}),
    ...(node.counts?.length ? {
      counts: node.counts.map(count => ({
        icon: count.icon, role: count.role ? KIT_ROLE[count.role] : ICON_META[count.icon]?.role ?? 'muted', text: count.text, alt: count.label, glyph: ICON_META[count.icon]?.glyph ?? '',
      })),
    } : {}),
    leading: leadOf(node, depth, ui, open, review),
    detail: detailOf(node, depth, ui, open, comments),
    ...(node.fold && node.children.length > 0 ? { chevron: { open: row.open, onToggle: () => toggle(node.key, row.open) } } : {}),
    ...(comments && node.pullRequest ? {
      reveal: {
        pinned: true,
        children: kit.IconButton({ id: `auto-fix:${node.key}`, icon: 'hammer', glyph: autoFixIcon(isAutoFixed), alt: autoFixName, pressed: isAutoFixed, onPress: pressAutoFix }),
      },
    } : {}),
    ...(openApp && depth === 0 && node.strong ? {
      reveal: {
        pinned: true,
        children: kit.IconButton({ id: `app:${node.key}`, icon: 'open-in-editor', glyph: NERD_ICONS.columns, alt: 'Open forge in the browser', onPress: () => openApp(node.key.replace('tracked:', '')) }),
      },
    } : {}),
    ...(action ? {
      reveal: {
        pinned: action.always,
        children: kit.IconButton({
          id: `editor:${node.key}`, icon: 'open-in-editor', alt: action.label,
          role: action.always ? 'warning' : 'muted',
          onPress: () => action.target && open(action.target),
        }),
      },
    } : {}),
  })
}

export type TrackerOptions = {
  editor?: string; signals?: Record<string, Signal>; open?: (command: string[]) => unknown; comments?: CommentActions
  review?: (worktree: string, editor: string[]) => unknown
  openApp?: (run: string) => unknown
  folds?: Record<string, boolean>; toggle?: (key: string, open: boolean) => unknown
}

export const schemaBreaks = (roots: Node[]): string[] => roots.flatMap(root => problemsOf(JSON.parse(JSON.stringify(root)), TREE_SCHEMA))

export const treeOf = (roots: Node[], ui: Ui, options: TrackerOptions = {}): RenderElement => {
  const { Box, Text } = ui.t
  const rows = roots.flatMap(root => flatten(groupReviews(root), options.folds ?? {}))
  const toggle = options.toggle ?? (() => undefined)
  const [firstBreak] = schemaBreaks(roots)
  return (
    <Box flexDirection="column" rowGap={0}>
      {firstBreak ? <Text key="schema-break" color={roleColor(ui, 'failed')}>{`Forge drew a node outside schemas/tree.schema.json: ${firstBreak}`}</Text> : null}
      {rows.map(row => line(row, ui, options.open ?? (() => undefined), toggle, options.comments, options.review, options.openApp))}
    </Box>
  )
}

export const tracker = (state: LensState, view: View, ui: Ui, options: TrackerOptions = {}): RenderElement =>
  treeOf([ticketTree(state, view, options.editor, options.signals)], ui, options)
