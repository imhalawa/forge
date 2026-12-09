import type { ElementTable, RenderElement } from 'claude-code'

import type { CleanupState, Environment, ForgeReport, LensState, StepState } from '../../types'
import { HoverReveal, makeKit, scopeOf, type Guide } from '../kit'
import type { Ui } from './band'
import { avatarSvg, glyph, type IconName, ROLES, type Role } from './design'
import { ticketUrl } from './links'
import { humanize } from '../state/registry'
import { CI_ROLE, type Signal, waitingOn } from '../adapters/github/parse'
import { manualDone, type PrNode, tree, type View } from '../state/tree'

type State = NonNullable<ForgeReport['state']>

// A lane's state as one of forge's icons. Its colour is the icon's role.
export const STATE_ICON: Record<State, IconName> = {
  pending: 'pending', building: 'progress', queue: 'waiting', waits: 'waiting', stopped: 'you', review: 'review',
  call: 'you', open: 'progress', ci: 'progress', passed: 'done', failed: 'failed', changes: 'progress', fixed: 'progress',
  approved: 'done', merged: 'merged', rebased: 'progress', done: 'done', confirmed: 'done',
}

// One row of the pane. Every label sits on the title's line as muted text (`count`) or on lines of its own under it
// (`note`, the PR's `signal`): nothing is drawn in a column at the right, so no width splits a label.
export type Count = { icon: IconName; text: string; role?: Role; label: string }

export type Node = {
  key: string
  icon: IconName
  role?: Role
  ref?: { text: string; href?: string | null }
  title: string
  tone?: 'you' | 'dim'
  strong?: boolean
  count?: string                // muted, after the title: "waits on 2 open sub-tasks"
  counts?: Count[]              // icons with a number, after the title: merged 2/5
  note?: string                 // muted, under the title
  // A row that folds: its children show only while it is open. `open` is its default, before the person toggles it.
  fold?: { open: boolean }
  // A row's one action: open its worktree (`target`), or run `press`; `icon` defaults to the editor's.
  action?: { label: string; target?: string[]; press?: () => unknown; icon?: 'open-in-editor' | 'refresh'; always: boolean }
  signal?: Signal
  // A sub-task's "review" rows fold into one icon button before its key (an eye on the desktop, `‹›` in the terminal); it opens the first worktree.
  review?: { label: string; target: string[] }
  children: Node[]
}

const foldReviews = (n: Node): Node => {
  const reviews = n.children.filter(c => c.icon === 'review' && c.action?.target)
  const rest = n.children.filter(c => !reviews.includes(c)).map(foldReviews)
  if (!reviews.length) return { ...n, children: rest }
  return { ...n, children: rest, review: { label: reviews.map(c => c.title).join(', '), target: reviews[0]!.action!.target! } }
}

// The command that opens a worktree in the editor, as a project: the whole folder, never one file. A known editor
// opens through its app; any other setting is a command with `{path}` in it ("code -n {path}"); "none" opens nothing.
const APPS: Record<string, string> = { vscode: 'Visual Studio Code', cursor: 'Cursor', zed: 'Zed', idea: 'IntelliJ IDEA' }
export const editorCommand = (path: string, editor = 'vscode'): string[] | null => {
  if (editor === 'none' || !path) return null
  if (editor.includes('{path}')) return editor.trim().split(/\s+/u).map(w => w.replaceAll('{path}', path))
  const app = APPS[editor]
  return app ? ['open', '-a', app, path] : null
}

// A title's leading "[Component] " is a label, not the title: it moves to the muted line under it.
export const splitPrefix = (title: string): { prefix?: string; rest: string } => {
  const m = /^\s*\[([^\]]+)\]\s*(.+)$/u.exec(title)
  return m ? { prefix: m[1]!.trim(), rest: m[2]! } : { rest: title }
}

// Break points a narrow pane can use in long unbroken words (paths, team names, export names): after `/`, `-`, `_`
// and `.`, and before a capital that follows a small letter. Invisible; words of 16 letters or fewer stay whole.
const ZWSP = '​'
export const breakable = (text: string): string =>
  text.replace(/\S{17,}/gu, word => word.replace(/([/\-_.])/gu, `$1${ZWSP}`).replace(/([a-z])([A-Z])/gu, `$1${ZWSP}$2`))

const WAITING: ReadonlySet<State> = new Set(['pending', 'waits', 'queue'])

const prNode = (n: PrNode, view: View, only: boolean, editor: string, signals: Record<string, Signal>): Node => {
  const row = view.registry.plan?.prs.find(r => r.pr === n.pr)
  const lane = view.registry.lanes.find(l => l.pr === n.pr && l.state !== 'dropped')
  const name = row?.name ?? humanize(n.branch, view.key) ?? n.pr
  const ref = n.number ? { text: `#${n.number}`, href: n.url } : undefined
  // A change not yet a PR, waiting on the person's review: say what to do, and offer the editor.
  if (n.state === 'review' && !n.number) {
    const target = lane?.worktree ? editorCommand(lane.worktree, editor) : null
    return {
      key: n.pr, icon: 'review', title: only ? 'Review and stage the change' : `Review and stage: ${name}`,
      tone: 'you', action: target ? { label: 'Review in the editor', target, always: true } : undefined, children: [],
    }
  }
  // An open lane's worktree opens in the editor from a hover action; a merged one has no worktree left.
  const target = lane?.worktree && n.state !== 'merged' ? editorCommand(lane.worktree, editor) : null
  // A held PR, or one that merges only after another is deployed, waits: forge does not ask to merge it.
  const after = row?.mergeAfter && view.registry.plan?.prs.find(r => r.pr === row.mergeAfter!.pr)
  const held = n.state !== 'merged' && (row?.hold || after)
    ? (row?.hold ? `Held: ${row.hold}` : `Merges after ${after?.name ?? row!.mergeAfter!.pr} is in ${row!.mergeAfter!.deployedTo}`) : undefined
  if (held) {
    return { key: n.pr, icon: 'waiting', ref, title: name, tone: 'dim', note: held, signal: n.url ? signals[n.url] : undefined, children: [] }
  }
  // A pull request closed without merging says so with the failed cross, whatever the lane's own state was.
  const closed = !!n.url && signals[n.url]?.state === 'CLOSED'
  return {
    key: n.pr, icon: closed ? 'closed' : STATE_ICON[n.state], ref, title: name,
    tone: n.needsYou ? 'you' : WAITING.has(n.state) ? 'dim' : undefined,
    action: target ? { label: 'Open in the editor', target, always: false } : undefined,
    // A merged PR needs no checks, reviewers or size: it is done.
    signal: n.url && n.state !== 'merged' ? signals[n.url] : undefined, children: [],
  }
}

const DEFAULT_ENVS: Environment[] = ['testing', 'acceptance', 'production']
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
// The usual three read short: Test, Acceptance, Production; any other name is capitalised as written.
const envLabel = (env: string) => (env === 'testing' ? 'Test' : capitalize(env))
const envIcon = (s: StepState | undefined): IconName => (!s || s === 'pending' ? 'ring' : stepIcon(s))
const stepIcon = (s: StepState | undefined): IconName =>
  s === 'done' || s === 'passed' ? 'done' : s === 'running' ? 'progress' : s === 'failed' ? 'failed' : s === 'waiting' ? 'you' : 'pending'
const count = (n: number, of: number, what: string) => `${n} of ${of} ${what}`
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

// A sub-task's title with its "[repo]" prefix moved under it.
const titled = (title: string | undefined, note?: string): Pick<Node, 'title' | 'note'> => {
  const { prefix, rest } = splitPrefix(title ?? '')
  const notes = [prefix, note].filter(Boolean)
  return { title: rest, note: notes.length ? notes.join(' · ') : undefined }
}

// The run as its five steps: Plan, Implement, Deploy, Verify, Clean up. Each step folds; the one in progress opens.
// Implement holds the sub-tasks and their PRs; Deploy and Clean up count sub-tasks; Verify checks each done criterion.
export const nodes = (state: LensState, view: View, editor = 'vscode', signals: Record<string, Signal> = {}, refresh?: () => unknown): Node => {
  const reg = view.registry
  const subs = tree(view, state)
  const prs = subs.flatMap(s => s.prs).filter(n => !n.dropped)
  const merged = prs.filter(n => n.state === 'merged').length
  const planned = (reg.plan?.prs.length ?? 0) > 0 || subs.length > 0
  // A sub-task with no pull request counts as much as one with: the run is not past a step while it is open.
  const manual = subs.filter(s => s.manual)
  const manualOpen = manual.filter(s => !manualDone(s)).length
  const coded = subs.filter(s => !s.manual)
  const implemented = (prs.length > 0 || manual.length > 0) && merged === prs.length && manualOpen === 0
  // What is not yet merged: pull requests still going, and sub-tasks with no pull request that are open.
  const openCount = prs.length - merged + manualOpen

  const tasks: Node[] = subs.map(s => {
    if (s.manual) {
      const finished = manualDone(s)
      return {
        key: s.key, icon: finished ? 'done' : 'pending', ref: { text: s.key, href: s.url }, ...titled(s.title), count: 'no pull request',
        tone: finished ? undefined : 'dim', children: [],
      }
    }
    const live = s.prs.filter(n => !n.dropped)
    const needs = live.some(n => n.needsYou)
    const done = live.length > 0 && live.every(n => n.state === 'merged')
    return {
      // A sub-task with a pull request going is in progress, blue, even when the person owes it a move: that shows on
      // its review row and its pull request, not on the sub-task.
      key: s.key, icon: done ? 'done' : needs || live.some(n => n.lane) ? 'progress' : 'pending',
      ref: { text: s.key, href: s.url },
      // A sub-task with no title yet (the tracker not read) reads as its first PR's name.
      ...titled(s.title || (live[0] && (view.registry.plan?.prs.find(r => r.pr === live[0]!.pr)?.name ?? humanize(live[0].branch, view.key)))),
      children: live.map(n => prNode(n, view, live.length === 1, editor, signals)),
    }
  })

  // Deploy: a sub-task is in an environment once every one of its PRs is deployed there. Sub-tasks live in production
  // fold into one row; the rest show, a deploy nobody started in amber.
  // The environments are the plan's own, in its order; a plan that names none deploys through the usual three.
  const environments = reg.plan?.environments?.length ? reg.plan.environments : DEFAULT_ENVS
  // A sub-task folded under "live in production" needs no environments: every one of them is done.
  const deployRow = (s: (typeof coded)[number], withEnvs = true): Node => {
    const envs = reg.deploy?.[s.key] ?? {}
    const waiting = environments.find(env => envs[env] === 'waiting')
    const started = Object.values(envs).some(v => v && v !== 'pending' && v !== 'waiting')
    const t = titled(s.title)
    const children: Node[] = withEnvs ? environments.map(env => ({
      key: `deploy:${s.key}:${env}`, icon: envIcon(envs[env]), title: envLabel(env),
      tone: envs[env] === 'waiting' ? 'you' as const : !envs[env] || envs[env] === 'pending' ? 'dim' as const : undefined, children: [],
    })) : []
    if (waiting) {
      return {
        key: `deploy:${s.key}`, icon: 'you', ref: { text: s.key, href: s.url }, title: t.title, tone: 'you',
        note: [t.note, `Merged, no deploy started in ${waiting}`, 'Start it in TeamCity'].filter(Boolean).join('\n'), children,
      }
    }
    return {
      key: `deploy:${s.key}`, icon: stepIcon(envs[environments.at(-1)!] ?? (started ? 'running' : 'pending')),
      ref: { text: s.key, href: s.url }, title: t.title, tone: started ? undefined : 'dim', note: t.note, children,
    }
  }
  const last = environments.at(-1)!
  const liveSubs = coded.filter(s => reg.deploy?.[s.key]?.[last] === 'done')
  const moving = coded.filter(s => reg.deploy?.[s.key]?.[last] !== 'done')
  const live = liveSubs.length
  const deployed = coded.length > 0 && live === coded.length && manualOpen === 0
  const deployRows: Node[] = [
    ...moving.map(s => deployRow(s)),
    ...(liveSubs.length ? [{
      key: 'deploy:live', icon: 'done' as IconName, title: `${plural(live, 'sub-task')} live in production`, tone: 'dim' as const,
      fold: { open: false }, children: liveSubs.map(s => deployRow(s, false)),
    }] : []),
  ]

  // Verify: each done criterion from Plan, checked in production by forge or by the person.
  const criteria = reg.plan?.done ?? []
  const verifyRows: Node[] = criteria.map((c, i) => {
    const st = reg.verify?.[String(i)]
    // The person checks it: Plan writes `you`; `user` is read the same way.
    const theirs = c.by === 'you' || (c.by as string) === 'user'
    const yours = theirs && deployed && st !== 'passed' && st !== 'failed'
    return {
      key: `verify:${i}`, icon: yours ? 'you' : stepIcon(st), title: c.criterion,
      tone: yours ? 'you' : !st || st === 'pending' ? 'dim' : undefined,
      note: theirs ? undefined : `Forge checks it${c.source ? ` in ${c.source}` : ''}`, children: [],
    }
  })
  // No done criteria is not a pass: Plan must settle them before anything is verified.
  if (criteria.length === 0 && deployed) {
    verifyRows.push({ key: 'verify:none', icon: 'you', title: 'No done criteria yet: Plan settles them', tone: 'you', children: [] })
  }
  const passed = criteria.filter((_, i) => reg.verify?.[String(i)] === 'passed').length
  const verified = criteria.length > 0 && passed === criteria.length
  const yoursOpen = verifyRows.filter(r => r.icon === 'you').length
  const theirsAll = criteria.filter(c => c.by === 'you' || (c.by as string) === 'user').length
  // Who checks: said once on the step, not under every criterion.
  const checker = theirsAll === 0 ? undefined : theirsAll === criteria.length ? 'yours to check' : `${theirsAll} yours to check`

  // Clean up: a sub-task is clean once its worktrees, branches and sessions are gone and it is done in the tracker.
  const clean = (k: keyof CleanupState) => subs.filter(s => {
    const c = reg.cleanup?.[s.key]
    return typeof c === 'object' && c[k] === true
  }).length
  const total = subs.length
  const cleanStage = (key: string, title: string, n: number): Node => ({
    key, icon: n === total && total > 0 ? 'done' : n > 0 ? 'progress' : 'pending', title,
    tone: n === 0 ? 'dim' : undefined, count: `${n} of ${total}`, children: [],
  })
  const pruned = reg.cleanup?.pruned === true
  const cleanRows: Node[] = [
    cleanStage('cleanup:worktrees', 'Worktrees removed', clean('worktrees')),
    cleanStage('cleanup:branches', 'Local and remote branches deleted', clean('branches')),
    { key: 'cleanup:prune', icon: pruned ? 'done' : 'pending', title: 'Stale refs pruned', tone: pruned ? undefined : 'dim', children: [] },
    cleanStage('cleanup:sessions', 'Sessions archived', clean('sessions')),
    cleanStage('cleanup:closed', 'Sub-tasks done', clean('closed')),
  ]
  const cleaned = total > 0 && clean('worktrees') === total && clean('branches') === total && clean('closed') === total

  // A step: its state icon (amber when something in it needs the person), its name, and its count inline. It folds;
  // the step in progress, or one that needs the person, opens.
  const needsIn = (rows: Node[]): boolean => rows.some(r => r.tone === 'you' || needsIn(r.children))
  const failedIn = (rows: Node[]): boolean => rows.some(r => r.icon === 'failed' || failedIn(r.children))
  const step = (key: string, title: string, done: boolean, current: boolean, more: Partial<Node> = {}): Node => {
    const children = more.children ?? []
    const needs = needsIn(children)
    const failed = !done && failedIn(children)
    return {
      key, icon: failed ? 'failed' : done ? 'done' : current ? 'progress' : needs ? 'you' : 'pending', title, strong: current || needs,
      tone: !done && !current && !needs && !failed ? 'dim' : undefined, fold: { open: (current || needs || failed) && children.length > 0 }, ...more, children,
    }
  }
  const sub = (key: string, title: string, done: boolean): Node =>
    ({ key, icon: done ? 'done' : 'pending', title, tone: done ? undefined : 'dim', children: [] })
  // A missing piece found after planning sends the run back to Plan until its sub-tasks exist.
  const gaps = Object.entries(reg.gaps ?? {}).sort(([a], [b]) => Number(a) - Number(b))
  const gapPlanning = gaps.some(([, g]) => g.state === 'planning')
  const gapRows: Node[] = gaps.map(([i, g]) => ({
    key: `gap:${i}`, icon: g.state === 'planning' ? 'progress' : 'done', title: `Missing: ${g.gap}`,
    note: g.subTasks?.length ? `${plural(g.subTasks.length, 'sub-task')} added` : undefined, children: [],
  }))
  const type = reg.plan?.parent?.type ?? 'story'
  const head = splitPrefix(state.title ?? reg.plan?.parent?.title ?? '')
  return {
    key: view.key, icon: type, ref: { text: view.key, href: ticketUrl(reg.plan?.trackerUrl, view.key) },
    title: head.rest, strong: true,
    action: refresh ? { label: 'Refresh', press: refresh, icon: 'refresh', always: true } : undefined,
    children: [
      step('plan', 'Plan', planned && !gapPlanning, !planned || gapPlanning, {
        counts: total > 0 ? [{ icon: 'breakdown', text: String(total), label: plural(total, 'sub-task') }] : undefined,
        children: [sub('plan:investigate', 'Investigate', planned), sub('plan:breakdown', 'Break down', planned), ...gapRows],
      }),
      step('implement', 'Implement', implemented, planned && !implemented, {
        counts: [
          prs.length ? { icon: 'merged', text: `${merged}/${prs.length}`, role: 'merged', label: count(merged, prs.length, 'merged') } : undefined,
          openCount > 0 ? { icon: 'progress', text: String(openCount), label: `${plural(openCount, 'sub-task')} open` } : undefined,
        ].filter((c): c is Count => !!c), children: tasks,
      }),
      step('deploy', 'Deploy', deployed, (implemented && !deployed) || (live > 0 && !deployed), {
        fold: { open: deployRows.length > 0 },
        counts: coded.length > 0 ? [{ icon: 'dot', text: `${live}/${coded.length}`, role: 'done', label: count(live, coded.length, 'live') }] : undefined,
        count: live === coded.length && manualOpen ? `waits on ${plural(manualOpen, 'open sub-task')}` : undefined, children: deployRows,
      }),
      // Verify shows once the plan has done criteria or the run is deployed; Clean up once verified: never as an empty row.
      ...(deployed || verified || criteria.length > 0 ? [step('verify', 'Verify', verified, deployed && !verified, {
        count: [yoursOpen > 0 ? `${yoursOpen} needs you` : criteria.length > 0 ? count(passed, criteria.length, 'hold') : undefined, checker]
          .filter(Boolean).join(' · ') || undefined,
        children: verifyRows,
      })] : []),
      ...(verified || cleaned || Object.keys(reg.cleanup ?? {}).length > 0 ? [step('cleanup', 'Clean up', cleaned, verified && !cleaned, { children: cleanRows })] : []),
    ],
  }
}

// The terminal's tree edge for a row that wraps: the first line draws the elbow, each later line only continues the
// trunk. An absolute box takes the row's height, so the edge never adds a line of its own; shortcut: 11 wrapped lines.
// The elbow's last dash belongs to the icon's box (`─[✓]`), so the edge ends one cell short of it.
const edge = (key: string, lasts: boolean[], t: Pick<ElementTable<'terminal'>, 'Box' | 'Text'>): RenderElement => {
  const { Box, Text } = t
  const trunk = lasts.slice(0, -1).map(last => (last ? '  ' : '│ ')).join('')
  const last = lasts[lasts.length - 1]!
  const first = trunk + (last ? '└' : '├')
  const more = trunk + (last ? ' ' : '│')
  return (
    <Box key={`edge:${key}`} position="relative" width={first.length} flexShrink={0}>
      <Box position="absolute" top={0} bottom={0} left={0} overflow="hidden">
        <Text color={ROLES.muted.hex} mono>{[first, ...Array<string>(11).fill(more)].join('\n')}</Text>
      </Box>
    </Box>
  )
}

// Each tree level is 3 cells deep; a row's guides sit at its open ancestors' cells.
const LEVEL = 3

type Flat = { n: Node; lasts: boolean[]; depth: number; guides: Guide[]; open: boolean; gap?: boolean; rule?: boolean }

// Whether a folding row is open: the person's toggle, else its default.
const isOpen = (n: Node, folds: Record<string, boolean>): boolean => folds[n.key] ?? n.fold?.open ?? true

// The rows to draw. The header's children (the steps) sit at the left edge with no tree line; under an open row its
// children follow, with tree lines.
const flatten = (n: Node, folds: Record<string, boolean>, lasts: boolean[] = [], root = true): Flat[] => {
  const open = isOpen(n, folds)
  const self: Flat = { n, lasts, depth: lasts.length * LEVEL, guides: [], open }
  if (!open) return [self]
  // Each step after the first starts a group: a line's space above it.
  if (root) return [self, ...n.children.flatMap((c, i) => flatten(c, folds, [], false).map((f, j) => (j === 0 && i > 0 ? { ...f, gap: true } : f)))]
  // An open step draws a rule under its title, and the tree's trunk starts on it.
  const rule: Flat[] = lasts.length === 0 && n.children.length > 0 ? [{ n, lasts: [], depth: 0, guides: [], open, rule: true }] : []
  return [self, ...rule, ...n.children.flatMap((c, i) => flatten(c, folds, [...lasts, i === n.children.length - 1], false))]
}

// A guide at an ancestor's cell runs on below a row while a later sibling at that level follows; on the last one
// it ends in a └. The devkit's rule, on forge's rows.
const withGuides = (rows: Flat[]): Flat[] =>
  rows.map(r => ({
    ...r,
    guides: r.lasts.flatMap((last, level) => {
      const at = level * LEVEL
      const deepest = level === r.lasts.length - 1
      if (deepest) return [{ at, end: last }]
      return last ? [] : [{ at }]
    }),
  }))

// What GitHub says about a PR, on lines under its name: whose move it is, its checks, its reviewers and its size.
// The pieces wrap as whole groups; past four reviewers the rest count as "+n".
const signalLine = (k: string, s: Signal, ui: Ui): RenderElement => {
  const { Box, Text } = ui.t
  const Svg = ui.t.Svg!
  const desktop = ui.surface !== 'terminal' && !!ui.t.Svg
  const status = waitingOn(s)
  const shown = s.reviewers.slice(0, 4)
  const more = s.reviewers.length - shown.length
  return (
    <Box key={`signal:${k}`} flexDirection="row" flexWrap="wrap" columnGap={1} alignItems="center">
      {status && (s.state === 'CLOSED' && desktop
        ? <Text color="#cf222e" backgroundColor="#ffebe9" weight="medium">{` ${status[0]} `}</Text>
        : <Text color={ROLES[status[1]].theme} weight="medium">{breakable(status[0])}</Text>)}
      {s.ci && glyph('dot', ui.surface, ui.t, CI_ROLE[s.ci])}
      {desktop
        ? shown.map(r => <Box key={`who:${k}:${r.login}`} flexShrink={0}><Svg source={avatarSvg(r.login, r.review)} alt={`${r.login} ${r.review}`} width={18} height={18} /></Box>)
        : shown.filter(r => r.review !== 'pending').map(r => <Text key={`who:${k}:${r.login}`} dimColor>{`${r.review === 'approved' ? '✓' : '✗'}${r.login}`}</Text>)}
      {more > 0 && <Text dimColor>{`+${more}`}</Text>}
      {s.files > 0 && <Text dimColor>{`${s.files} file${s.files === 1 ? '' : 's'}`}</Text>}
      {s.files > 0 && <Text color={ROLES.done.hex}>{`+${s.additions}`}</Text>}
      {s.files > 0 && <Text color={ROLES.failed.hex}>{`−${s.deletions}`}</Text>}
    </Box>
  )
}

const line = (r: Flat, ui: Ui, open: (command: string[]) => unknown, toggle: (key: string, open: boolean) => unknown): RenderElement => {
  const { n } = r
  const { Box, Text, Link } = ui.t
  const kit = makeKit(ui.t, ui.surface)
  const desktop = kit.desktop
  const soft = (text: string) => (desktop ? breakable(text) : text)
  // The terminal draws a Link as its text and then its URL, so there the key is a plain Button that opens the URL.
  const href = n.ref?.href
  const termLink = !!href && !desktop
  const ref = n.ref && (href && Link && desktop ? <Link href={href}>{n.ref.text}</Link> : n.ref.text)
  const color = n.tone === 'you' ? ROLES.you.theme : undefined
  const rowKey = `row:${n.key}`
  // The kit's hover: the row tints under the pointer, and a secondary action shows only then. The header row, with its
  // Refresh button, does not tint: the button would sit white on a grey row.
  const scope = scopeOf(rowKey)
  // A folding row's chevron shows only under the pointer on the desktop, so the rows line up with those that never fold.
  // It sits absolute at the row's right edge, so showing it moves nothing.
  const chevron = n.fold && n.children.length > 0 && (
    <Box key={`fold:${n.key}`} position="absolute" top={0} right={0} display="none" hover={{ scope, display: 'flex' }}>
      {kit.control(`toggle:${n.key}`, r.open ? 'chevron-down' : 'chevron-right', ROLES.muted.hex, r.open ? 'Fold' : 'Open', () => toggle(n.key, r.open))}
    </Box>
  )
  // The terminal draws a tree row's icon in a box that joins the elbow (`├─[✓] `), and the review button just after it.
  const boxed = r.lasts.length > 0
  const lead = (
    <Box key={`lead:${n.key}`} flexDirection="row" flexShrink={0}>
      {boxed ? <Text><Text color={ROLES.muted.hex} mono>─[</Text>{glyph(n.icon, ui.surface, ui.t, n.role)}<Text color={ROLES.muted.hex} mono>]</Text></Text> : glyph(n.icon, ui.surface, ui.t, n.role)}
      <Text> </Text>
      {n.review && <kit.Button key={`open:${n.key}`} plain label={n.review.label} onPress={() => open(n.review!.target)}>{kit.pressable('‹›')}</kit.Button>}
      {n.review && <Text> </Text>}
    </Box>
  )
  const title = (
    <Text color={color} dimColor={n.tone === 'dim'} weight={n.strong ? 'medium' : undefined}>
      {ref && !termLink && <Text dimColor={n.tone !== 'you'}>{ref}</Text>}
      {ref && !termLink ? ` ${soft(n.title)}` : soft(n.title)}
      {n.count && <Text dimColor weight="regular">{` · ${n.count}`}</Text>}
    </Text>
  )
  const heading = termLink ? (
    <Box key={`ref:${n.key}`} flexDirection="row" flexWrap="wrap" columnGap={1}>
      <kit.Button key={`link:${n.key}`} plain label={n.ref!.text} onPress={() => open(['open', href!])}>{kit.pressable(n.ref!.text)}</kit.Button>
      {title}
    </Box>
  ) : title
  return (
    <Box key={rowKey} flexDirection="row" alignItems={desktop ? 'flex-start' : 'stretch'} columnGap={desktop ? 1 : 0} position="relative" overflow="hidden"
      marginTop={r.gap ? 1 : 0} paddingLeft={desktop ? r.depth : 0} hover={desktop && n.action?.icon !== 'refresh' ? { scope, backgroundColor: kit.theme.hover } : undefined}>
      {desktop ? kit.guides(n.key, r.guides) : r.lasts.length > 0 && edge(n.key, r.lasts, ui.t)}
      {chevron}
      {desktop ? glyph(n.icon, ui.surface, ui.t, n.role) : lead}
      {desktop && n.review && (
        <Box key={`review:${n.key}`} position="relative" flexShrink={0}>
          {glyph('review', ui.surface, ui.t)}
          <Box position="absolute" top={0} left={0}>
            <kit.Button key={`open:${n.key}`} plain onPress={() => open(n.review!.target)}><Text color="transparent">{' '}</Text></kit.Button>
          </Box>
        </Box>
      )}
      <Box flexDirection="column" flexGrow={1} flexShrink={1} minWidth={0}>
        {n.counts && n.counts.length > 0 ? (
          <Box key={`head:${n.key}`} flexDirection="row" flexWrap="wrap" columnGap={1} alignItems="center">
            {heading}
            {n.counts.map(c => (
              <Box key={`count:${n.key}:${c.icon}`} flexDirection="row" columnGap={1} alignItems="center">
                {glyph(c.icon, ui.surface, ui.t, c.role)}
                <Text dimColor>{c.text}</Text>
              </Box>
            ))}
          </Box>
        ) : heading}
        {n.note && n.note.split('\n').map((l, i) => <Text key={`note:${n.key}:${i}`} dimColor>{soft(l)}</Text>)}
        {n.signal && signalLine(n.key, n.signal, ui)}
      </Box>
      {!desktop && n.action && <Text> </Text>}
      {n.action && n.action.press && n.action.icon === 'refresh' && desktop ? (
        <Box key={`action:${n.key}`} borderStyle="round" borderColor={kit.theme.border} paddingX={1} flexShrink={0}>
          <kit.Button key={`refresh:${n.key}`} plain label={n.action.label} onPress={n.action.press} />
        </Box>
      ) : n.action && HoverReveal(kit, `action:${n.key}`, scope, n.action.always,
        kit.control(`${n.action.icon ?? 'editor'}:${n.key}`, n.action.icon ?? 'open-in-editor',
          n.action.icon === 'refresh' ? ROLES.muted.hex : n.action.always ? ROLES.you.hex : ROLES.muted.hex, n.action.label,
          () => (n.action!.press ? n.action!.press() : n.action!.target && open(n.action!.target))))}
    </Box>
  )
}

// The rule under an open step's title; the tree's trunk starts on it.
const ruleLine = (r: Flat, ui: Ui): RenderElement => {
  const { Box, Text } = ui.t
  const kit = makeKit(ui.t, ui.surface)
  // A 1 px line drawn wide and clipped by the row, so it runs the pane's whole width.
  return kit.desktop
    ? (
      <Box key={`rule:${r.n.key}`} flexDirection="row" overflow="hidden">
        <kit.Svg source={`<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1"><rect width="1600" height="1" fill="${kit.theme.border}"/></svg>`} alt="" width={1600} height={1} />
      </Box>
    )
    : <Text key={`rule:${r.n.key}`} color={ROLES.muted.hex} mono>{`┬${'─'.repeat(30)}`}</Text>
}

// Below the tree, one section per change being built: every rule in full, ticked off as the build goes.
export const building = (view: View, ui: Ui): RenderElement[] => {
  const { Box, Text } = ui.t
  return view.registry.lanes.filter(l => l.state === 'building').flatMap(l => {
    const row = view.registry.plan?.prs.find(r => r.pr === l.pr)
    const rules = row?.rules ?? row?.criteria ?? []
    if (rules.length === 0) return []
    const done = new Set(l.rules?.done ?? [])
    const now = l.rules?.now ?? null
    const name = row?.name ?? humanize(l.branch, view.key) ?? l.pr
    return [(
      <Box key={`building:${l.id}`} flexDirection="column" marginTop={1}>
        <Box key={`building-head:${l.id}`} flexDirection="row" columnGap={1}>
          {glyph('build', ui.surface, ui.t, 'progress')}
          <Box flexGrow={1} flexShrink={1} minWidth={0}>
            <Text weight="medium">{`Building the ${name}`}<Text dimColor weight="regular">{` · ${done.size} of ${rules.length}`}</Text></Text>
          </Box>
        </Box>
        {rules.map((rule, i) => (
          <Box key={`rule:${l.id}:${i}`} flexDirection="row" columnGap={1} alignItems="flex-start">
            {glyph(done.has(i) ? 'done' : now === i ? 'progress' : 'pending', ui.surface, ui.t)}
            <Box flexGrow={1} flexShrink={1} minWidth={0}><Text dimColor={now !== i}>{rule}</Text></Box>
          </Box>
        ))}
      </Box>
    )]
  })
}

export const tracker = (state: LensState, view: View, ui: Ui, opts: {
  editor?: string; signals?: Record<string, Signal>; open?: (command: string[]) => unknown; refresh?: () => unknown
  folds?: Record<string, boolean>; toggle?: (key: string, open: boolean) => unknown
} = {}): RenderElement => {
  const { Box } = ui.t
  const tree = nodes(state, view, opts.editor, opts.signals, opts.refresh)
  const rows = withGuides(flatten(foldReviews(tree), opts.folds ?? {}))
  const toggle = opts.toggle ?? (() => undefined)
  return (
    <Box flexDirection="column" rowGap={0}>
      {rows.map(r => (r.rule ? ruleLine(r, ui) : line(r, ui, opts.open ?? (() => undefined), toggle)))}
      {building(view, ui)}
    </Box>
  )
}
