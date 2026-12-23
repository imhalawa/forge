import { expect, mock, test } from 'claude-code/testing'
import { countIcons, noteIcons } from '../../src/views/terminal-icons'
import { toFix } from '../../src/state/comments'
import { mergeTokens } from '../../src/kit/tokens'

import type { ForgeReport, LensState } from '../../types'
import { conductor, lane, laneOf, REGISTRY, SCENARIOS } from './fixtures'
import { pane } from '../../src/views/pane'
import { type Node as TreeNode, readableTestName, STATE_ICON, ticketTree, trackedTree } from '../../src/views/nodes'
import { RUN_STATES } from '../../src/kit'
import { problemsOf } from '../../src/state/json-schema'
import { TREE_SCHEMA } from '../../src/views/tree-schema'
import { schemaBreaks } from '../../src/views/presentation'
import { treeOf } from '../../src/views/tracker'
import { apply, EMPTY } from '../../src/state/report'
import { checksOf, ciOf, openThreadsOf, parseSignal, type Signal, threadsOf, waitingOn } from '../../src/adapters/github/parse'
import { read, STATES } from '../fixtures/states'
import { withBreakPoints, editorCommand, splitPrefix } from '../../src/views/text'
import { type View, workItems } from '../../src/state/tree'

type Node = { type: string; props: Record<string, unknown>; children?: unknown }
const make = (type: string) => (props: Record<string, unknown>) => ({ type, props }) as never
const table = { Box: make('Box'), Text: make('Text'), Svg: make('Svg'), Link: make('Link'), Button: make('Button') } as never
const ui = { surface: 'desktop', t: table } as const
const uiTerminal = { surface: 'terminal', t: table } as const

const kids = (node: Node): unknown[] => {
  const cell = node.children ?? node.props?.children
  return (Array.isArray(cell) ? cell : [cell]).flat(Infinity as 1)
}
const isNode = (value: unknown): value is Node => typeof value === 'object' && value !== null && 'type' in value

const inline = (key: unknown): string => {
  if (typeof key === 'string' || typeof key === 'number') return String(key)
  if (isNode(key) && key.type === 'Link') return kids(key).map(inline).join('') || String(key.props.label ?? key.props.href)
  if (isNode(key) && key.type === 'Text') return kids(key).map(inline).join('')
  return ''
}

const lines = (value: unknown): string[] => {
  if (typeof value === 'string' || typeof value === 'number') return [String(value)]
  if (!isNode(value)) return []
  if (String(value.props?.key).startsWith('name-trunk')) return []
  if (value.type === 'Svg') return []
  if (value.type === 'Button' && /^(link|ref):/u.test(String(value.props.key))) return [String(value.props.label)]
  if (value.type === 'Button' && kids(value).some(key => isNode(key) && key.props.underline)) return []
  if (value.type === 'Text') return [kids(value).map(inline).join('').split('\n')[0]!]
  const inner = kids(value).map(lines)
  if (value.props?.flexDirection === 'row') {
    const flush = value.props.columnGap === 0 || /^(lead|guide):/u.test(String(value.props.key))
    const one = flush ? inner.map(lane => lane.join(' ')).join('') : inner.flat().filter(Boolean).join(' ')
    return one ? [one] : []
  }
  return inner.flat()
}
const text = (value: unknown) => lines(value).join(' ')
const find = (value: unknown, ok: (node: Node) => boolean): Node[] =>
  isNode(value) ? [...(ok(value) ? [value] : []), ...kids(value).flatMap(key => find(key, ok))] : []
const rows = (value: unknown) =>
  find(value, node => String(node.props.key ?? '').startsWith('row:')).map(node => lines(node)[0])

const fold = (reports: ForgeReport[]): LensState => reports.reduce(apply, EMPTY)
const needing = (report: ForgeReport, ask: string): ForgeReport => ({ ...report, needsYou: true, ask })

test('pane lane row has icon, name, word, full branch, signals', () => {
  const tree = pane(fold(SCENARIOS[9]), ui)
  expect(rows(tree)[0]).toBe('wt-1 · S1·1 Your call')
  expect(lines(tree)).toContain('base main, #41, 7/7, 2 approvals, all merge rules met')
})

test('pane never truncates the branch', () =>
  expect(lines(pane(fold(SCENARIOS[9]), ui))).toContain('PROJ-123-refund-metric'))

test('planning pane shows three stages', () =>
  expect(rows(pane(fold(SCENARIOS[1]), ui))).toEqual(['Problem Your review', 'Approach next', 'Sub-tasks next']))

test('terminal pane uses glyphs', () =>
  expect(lines(pane(fold(SCENARIOS[9]), uiTerminal))[3]?.startsWith('\uf04b wt-1 · S1·1')).toBe(true))

test('pane head: ticket, then the count', () => {
  const lane = lines(pane(fold(SCENARIOS[9]), ui))
  expect(lane[0]).toBe('PROJ-123 Refund metric')
  expect(lane[1]).toBe('0 of 4 merged, 1 needs you')
})

test('pane Now box lists every call, outlined in the accent', () => {
  const tree = pane(fold([...SCENARIOS[5], needing(lane('wt-1', 'review', 'review'), 'Review wt-1')]), ui)
  const [now] = find(tree, node => node.props.key === 'now')
  expect(now?.props.borderColor).toBe('suggestion')
  expect(now?.props.paddingY).toBe(0)
  expect(lines(now)).toEqual(['Narrow criterion 2?', 'Review wt-1'])
})

test('only a lane needing you is outlined, with paddingY 0', () => {
  const outlined = find(pane(fold(SCENARIOS[9]), ui), node => node.props.borderStyle !== undefined)
  expect(outlined.map(node => String(node.props.key))).toEqual(['now', 'row:wt-1 · S1·1'])
  for (const nodeItem of outlined) {
    expect(nodeItem.props.borderColor).toBe('suggestion')
    expect(nodeItem.props.paddingY).toBe(0)
  }
})

test('signals show comments fixed and the step', () =>
  expect(lines(pane(fold(SCENARIOS[7]), ui))).toContain('base main, #41, 5/7, 1 comment fixed, checks running'))

test('a lane without a PR shows its base and step', () =>
  expect(lines(pane(fold(SCENARIOS[4]), ui))).toContain('base main, criterion 1 of 3'))

test('the pane with no run', () =>
  expect(lines(pane(EMPTY, ui))).toEqual(['No forge run in this session']))

test('a pane that cannot read the forge store says so, and why, above the lens rows', () => {
  const state = fold(SCENARIOS[11])
  const text = lines(pane(state, ui, undefined, { storeError: 'no server answered forge' } as never)).join('\n')
  expect(text).toContain('Forge cannot read its store: no server answered forge')
  expect(lines(pane(state, ui)).join('\n')).not.toContain('cannot read its store')
})

test('the pane once delivered', () =>
  expect(lines(pane(fold(SCENARIOS[11]), ui))[1]).toBe('4 of 4 merged, delivered'))

test('the pane head keeps the first title', () =>
  expect(lines(pane(fold([conductor('started', 'Retry failed refunds'), conductor('delivered', 'PROJ-123 delivered')]), ui))[0])
    .toBe('PROJ-123 Retry failed refunds'))

test('a lane row shows its session on the signals line', () =>
  expect(lines(pane(fold([conductor('started', 'x'), lane('wt-1', 'progress', 'building', { step: 'criterion 1 of 3', session: 'sess-7f2' })]), ui)))
    .toContain('base main, criterion 1 of 3, session sess-7f2'))

test('Now box rows are keyed by who needs you', () => {
  const tree = pane(fold([...SCENARIOS[5], needing(lane('wt-1', 'review', 'review'), 'Review wt-1')]), ui)
  expect(find(tree, node => String(node.props.key ?? '').startsWith('call:')).map(node => node.props.key))
    .toEqual(['call:wt-2 · S1·2', 'call:wt-1 · S1·1'])
})

test('planning leaves out the merged count', () => {
  expect(lines(pane(fold(SCENARIOS[1]), ui))[1]).toBe('1 needs you')
  const quiet = lines(pane(fold(SCENARIOS[1].slice(0, 4)), ui))
  expect(quiet.some(lane => lane.includes('merged'))).toBe(false)
  expect(quiet).not.toContain('')
})

test('every scenario draws on both tables', () => {
  for (const reports of Object.values(SCENARIOS)) {
    for (const unit of [ui, uiTerminal]) {
      expect(() => pane(fold(reports), unit)).not.toThrow()
    }
  }
})

const TOOL = 'mcp__forge__forge_report'
const BAND = {
  plugin: 'forge',
  component: 'AbovePrompt',
  props: { hasSurvey: false, isWorking: false, maxRows: 10, bodyColumns: 80, scroll: { offset: 0, bodyRows: 10 }, view: {} },
} as const
const PANE = {
  plugin: 'forge',
  component: 'Pane',
  requestId: 'forge',
  props: { title: 'Forge', isFocused: false, bodyColumns: 40, placement: 'dock', scroll: { offset: 0, bodyRows: 30 }, view: {} },
} as const

type Seen = { status: (string | undefined)[]; toasts: string[]; sounds: unknown[]; opened: unknown[] }
type On = Parameters<Extract<Parameters<typeof test>[1], (...first: never[]) => unknown>>[1]
const watch = (on: On): Seen => {
  const seen: Seen = { status: [], toasts: [], sounds: [], opened: [] }
  on('ui.status', (_, event) => { seen.status.push(event.text); return { value: undefined } })
  on('ui.toast', (_, event) => { seen.toasts.push(event.text); return { value: undefined } })
  on('audio.play', (_, event) => { seen.sounds.push(event.clip); return { value: undefined } })
  on('ui.open', (_, event) => { seen.opened.push(event.id); return { value: { isPlaced: true } } })
  return seen
}
const passPrompts = (on: unknown) =>
  (on as (event: string, hook: (...first: any[]) => unknown) => void)('prompt.submit', (_$: unknown, event: { text: string }) => ({ text: event.text }))

const workOn = ($: { prompt: { submit: (event: never) => Promise<unknown> } }, key = 'PROJ-1') =>
  $.prompt.submit({ text: `Carry on with ${key}` } as never)

const report = ($: { tool: { call: (event: never) => Promise<unknown> } }, report: ForgeReport) =>
  $.tool.call({ tool: TOOL, ...report } as never)

test('the pane opens on the first report only', async ($, on) => {
  const seen = watch(on)
  for (const reportItem of SCENARIOS[4]) await report($, reportItem)
  expect(seen.opened).toEqual(['forge'])
})

test('the session reaches the pane through forge_report', async ($, on) => {
  watch(on)
  await report($, conductor('started', 'x'))
  await report($, lane('wt-1', 'progress', 'building', { session: 'sess-7f2' }))
  const mounted = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(lines(await mounted.drawn())).toContain('base main, session sess-7f2')
  await mounted.unmount()
})

const engineStart = (on: On) => {
  const registered: { tools: unknown[]; commands: unknown[] } = { tools: [], commands: [] }
  on('tool.register', (_, event) => { registered.tools.push(event); return { value: { tool: TOOL } } })
  on('command.register', (_, event) => { registered.commands.push(event); return { value: { command: event.name } } })
  on('session.start', (_, event) => ({ cwd: event.cwd }))
  return registered
}

test('forge_report is in the prompt\'s tool list, and no command is needed for the pane', async ($, on) => {
  watch(on)
  const registered = engineStart(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect(registered.tools).toEqual([expect.objectContaining({ name: 'forge_report', isDeferred: false }), expect.objectContaining({ name: 'forge_track', isDeferred: false }), expect.objectContaining({ name: 'forge_pane' }), expect.objectContaining({ name: 'forge_auto_fix' }), expect.objectContaining({ name: 'forge_review' }), expect.objectContaining({ name: 'forge_open' })])
  expect(registered.commands).toEqual([])
})

test('forge_pane opens the pane', async ($, on) => {
  const seen = watch(on)
  engineStart(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const { result: out } = await $.tool.call({ tool: 'mcp__forge__forge_pane' } as never) as { result?: string }
  expect(seen.opened).toEqual(['forge'])
  expect(out).toBe('Forge pane opened.')
})

test('typing /forge opens the pane; other prompts do not', async ($, on) => {
  const seen = watch(on)
  engineStart(on)
  ;(on as (event: string, hook: (...first: any[]) => unknown) => void)('prompt.submit', (_$: unknown, event: { text: string }) => ({ text: event.text }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.submit({ text: 'hello' } as never)
  expect(seen.opened).toEqual([])
  await $.prompt.submit({ text: '/forge PROJ-1' } as never)
  expect(seen.opened).toEqual(['forge'])
})

test('a key named in a prompt asks the model to confirm it, and opens nothing until forge_track confirms it', async ($, on) => {
  const seen = watch(on)
  engineStart(on)
  const notes: (readonly string[] | undefined)[] = []
  ;(on as (event: string, hook: (...first: any[]) => unknown) => void)('prompt.submit', (_$: unknown, event: { text: string; context?: readonly string[] }) => { notes.push(event.context); return { text: event.text } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.submit({ text: 'look at PROJ-77, then PROJ-77 again' } as never)
  expect(notes.at(-1)?.join('\n')).toContain('PROJ-77')
  expect(seen.opened).toEqual([])
  await $.prompt.submit({ text: 'a peer names PROJ-88', origin: { kind: 'peer' } } as never)
  expect(notes.at(-1)).toBeUndefined()
  expect(await $.tool.call({ tool: 'mcp__forge__forge_track', keys: ['PROJ-77'] } as never)).toMatchObject({ result: 'forge-lens tracks PROJ-77.' })
  expect(seen.opened).toEqual(['forge'])
  await $.prompt.submit({ text: 'PROJ-77 still' } as never)
  expect(notes.at(-1)).toBeUndefined()
})

test('the plugin-qualified /forge:forge opens the pane too', async ($, on) => {
  const seen = watch(on)
  engineStart(on)
  ;(on as (event: string, hook: (...first: any[]) => unknown) => void)('prompt.submit', (_$: unknown, event: { text: string }) => ({ text: event.text }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.submit({ text: '/forge:forge PROJ-1' } as never)
  expect(seen.opened).toEqual(['forge'])
})

test('the model starting forge through the Skill tool opens the pane; another skill does not', async ($, on) => {
  const seen = watch(on)
  engineStart(on)
  on('tool.call', { tool: 'Skill' } as never, (() => ({ result: 'ok' })) as never)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.tool.call({ tool: 'Skill', skill: 'superpowers:brainstorming' } as never)
  expect(seen.opened).toEqual([])
  await $.tool.call({ tool: 'Skill', skill: 'forge:forge' } as never)
  expect(seen.opened).toEqual(['forge'])
})

test('the pane opens again when the ticket changes', async ($, on) => {
  const seen = watch(on)
  await report($, conductor('started', 'A'))
  await report($, lane('wt-1', 'progress', 'building'))
  await report($, { ...conductor('started', 'B'), ticket: 'PROJ-9' })
  expect(seen.opened).toEqual(['forge', 'forge'])
})

test('a lane report for a ticket not on view changes nothing', async ($, on) => {
  const seen = watch(on)
  await report($, conductor('started', 'A'))
  const out = await report($, { ...needing(lane('wt-1', 'review', 'review'), 'Review wt-1'), ticket: 'PROJ-9' }) as { result: string }
  expect(out.result).toContain('shows PROJ-123')
  expect(seen.toasts).toEqual([])
  const mounted = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(lines(await mounted.drawn())).not.toContain('PROJ-123-refund-metric')
  await mounted.unmount()
})

const VIEW: View = { key: 'PROJ-1', registry: REGISTRY, remote: 'git@github.com:o/r.git' }
const withLane = (id: string, state: string, extra: Record<string, unknown> = {}): View =>
  ({ ...VIEW, registry: { ...REGISTRY, lanes: REGISTRY.lanes.map(lane => (lane.id === id ? { ...lane, state, ...extra } : lane)) } })
const links = (value: unknown) => find(value, node => node.type === 'Link').map(node => node.props.href)

test('the tracker shows each work item with its PRs directly under it, all hanging off a base line under the story', () =>
  expect(lines(pane(EMPTY, uiTerminal, VIEW)).map(line => (line.startsWith('┬─') ? '┬─' : line))).toEqual([
    '\uf02e  PROJ-1 Retire the old card readers 0/2',
    '┬─',
    '├─ \uf042  PROJ-2 Remove config \uf407  1/2',
    '│ ├── \uf419  #41 Remove the config',
    '│ └── \uf10c  Remove the config docs',
    '└─ \uf042  PROJ-3 Remove scope',
    '  └── \uf0e3  Wt 2',
  ]))

const URL41 = 'https://github.com/o/r/pull/41'
const deployFact = (tracks: unknown[], over: Record<string, unknown> = {}) => ({ [URL41]: { teamcity: { facet: { tracks }, readAt: 1, ok: true, why: null, ...over } } })
const merged41 = { ...REGISTRY, lanes: REGISTRY.lanes.map(lane => (lane.id === 'wt-1' ? { ...lane, prUrl: URL41 } : lane)) }

test('a merged PR lists each environment straight under it, with its state, and no Deploy row', () => {
  const facts = deployFact([{ env: { testing: { state: 'done', build: { number: '7', url: 'https://tc/7' } }, acceptance: { state: 'running' }, production: { state: 'pending' } } }])
  const lane = lines(pane(EMPTY, uiTerminal, { ...VIEW, registry: merged41, facts } as never)).join('\n')
  expect(lane).toContain('│ ├─ \uf419  #41 Remove the config\n│ │ ├── \uf00c  #7 Test\n│ │ ├── \uf042  Acceptance\n│ │ └── \uf10c  Production')
})

test('a merged PR whose rows are all done folds, and the build number of an environment links to its build', () => {
  const facts = deployFact([{ env: { testing: { state: 'done', build: { number: '7', url: 'https://tc/7' } } } }])
  expect(lines(pane(EMPTY, uiTerminal, { ...VIEW, registry: merged41, facts } as never)).join('\n')).not.toContain('Deploy')
  const prOpen = { folds: { 'S1·1': true } } as never
  const desktop = pane(EMPTY, ui, { ...VIEW, registry: merged41, facts } as never, prOpen)
  expect(find(desktop, node => node.type === 'Link' && node.props.href === 'https://tc/7').map(node => inline(node))).toEqual(['#7'])
  const terminal = pane(EMPTY, uiTerminal, { ...VIEW, registry: merged41, facts } as never, prOpen)
  expect(find(terminal, node => node.type === 'Button' && String(node.props.key).includes(':stage:')).map(node => node.props.label)).toEqual(['#7'])
})

test('a PR that is not merged has no deploy line, even if a fact exists', () => {
  const registry = { ...merged41, lanes: merged41.lanes.map(lane => (lane.id === 'wt-1' ? { ...lane, state: 'passed' } : lane)) }
  const facts = deployFact([{ env: { testing: { state: 'done' } } }])
  expect(lines(pane(EMPTY, uiTerminal, { ...VIEW, registry, facts } as never)).join('\n')).not.toContain('Test')
})

test('a deploy nobody started, and a pipeline that could not be read, are said under the PR', () => {
  const waiting = deployFact([{ env: { testing: { state: 'waiting' }, production: { state: 'pending' } } }])
  expect(lines(pane(EMPTY, uiTerminal, { ...VIEW, registry: merged41, facts: waiting } as never)).join('\n')).toContain('│ │ ├── \uf0f3  Test\n│ │ ├── \uf10c  Production')
  expect(lines(pane(EMPTY, uiTerminal, { ...VIEW, registry: merged41, facts: waiting } as never)).join('\n')).toContain('No deploy has started in Test: start it in TeamCity')
  const unmapped = { [URL41]: { teamcity: { facet: null, readAt: 1, ok: false, why: 'unmapped' } } }
  expect(lines(pane(EMPTY, uiTerminal, { ...VIEW, registry: merged41, facts: unmapped } as never)).join('\n')).toContain('No pipeline is mapped for this repo')
})

test('a missing or refused TeamCity token says so, with a link to create one', () => {
  const link = 'https://tc.example/profile.html?item=accessTokens'
  const facts = { [URL41]: { teamcity: { facet: null, readAt: 1, ok: false, why: 'notoken', link } } }
  const desktop = pane(EMPTY, ui, { ...VIEW, registry: merged41, facts } as never)
  expect(find(desktop, node => node.type === 'Link' && node.props.href === link).map(node => inline(node))).toEqual(['Create a token'])
  const terminal = pane(EMPTY, uiTerminal, { ...VIEW, registry: merged41, facts } as never)
  expect(find(terminal, node => node.type === 'Button' && String(node.props.key).startsWith('link:token:')).map(node => node.props.label)).toEqual(['Create a token'])
  expect(lines(terminal).join('\n')).toContain('Claude has no TeamCity token')
})

test("the environments under a PR are the ones the pipeline has, not a fixed list", () => {
  const facts = deployFact([{ env: { staging: { state: 'done' }, production: { state: 'pending' } } }])
  const lane = lines(pane(EMPTY, uiTerminal, { ...VIEW, registry: merged41, facts } as never)).join('\n')
  expect(lane).toContain(' \uf00c  Staging')
  expect(lane).toContain(' \uf10c  Production')
  expect(lane).not.toContain('Acceptance')
})

test('a work item\'s criteria sit under one Acceptance criteria row on its last PR, which counts the met ones and asks you for yours once it is live', () => {
  const registry = {
    ...REGISTRY,
    plan: { ...REGISTRY.plan!, done: [
      { criterion: 'No service calls the scope', by: 'forge', source: 'Datadog', subTask: 'PROJ-2' },
      { criterion: 'The settings page still loads', by: 'you', subTask: 'PROJ-2' },
    ] },
    deploy: { 'PROJ-2': { testing: 'done', acceptance: 'done', production: 'done' }, 'PROJ-3': { testing: 'done', acceptance: 'done', production: 'done' } },
    verify: { 0: 'passed' },
  } as never
  const lane = lines(pane(EMPTY, uiTerminal, { ...VIEW, registry }))
  expect(lane).toContain('│ └─ \uf10c  Remove the config docs')
  expect(lane).toContain('│   └─ \uf0f3  Acceptance criteria 1/2')
  expect(lane).toContain('│     ├── \uf00c  No service calls the scope')
  expect(lane).toContain('│     │   Forge checks it in Datadog')
  expect(lane).toContain('│     └── \uf0f3  The settings page still loads')
  expect(lane.join('\n')).not.toContain('Verify')
})

test('a PR without a name reads its branch in words', () =>
  expect(lines(pane(EMPTY, uiTerminal, VIEW))).toContain('  └── \uf0e3  Wt 2'))

test('in the terminal a change waiting on your review is one code button right before the sub-task name, not a row', () => {
  const tree = pane(EMPTY, uiTerminal, withLane('wt-2', 'review', { worktree: '/r/.worktrees/PROJ-1-wt-2' }))
  expect(lines(tree).join('\n')).not.toContain('Review and stage')
  const review = find(tree, node => node.type === 'Button' && node.props.label === 'Review and stage the change')
  expect(review).toHaveLength(1)
  expect(find(review[0]!, node => node.type === 'Text' && node.props.underline === true && kids(node)[0] === '\uf121')).toHaveLength(1)
})

test('in the terminal a PR in work opens in the editor from one code button before its name, with no label at the right', () => {
  const opened: string[][] = []
  const tree = pane(EMPTY, uiTerminal, withLane('wt-2', 'building', { worktree: '/r/.worktrees/PROJ-1-wt-2' }), { open: cell => { opened.push(cell) } })
  expect(lines(tree).join('\n')).not.toContain('Open in the editor')
  const opener = find(tree, node => node.type === 'Button' && node.props.label === 'Open in the editor')
  expect(opener).toHaveLength(1)
  expect(find(opener[0]!, node => node.type === 'Text' && kids(node)[0] === '\uf121')).toHaveLength(1)
  ;(opener[0]!.props.onPress as () => void)()
  expect(opened).toEqual([['open', '-a', 'Visual Studio Code', '/r/.worktrees/PROJ-1-wt-2']])
})

test('on the desktop a change waiting on your review is one eye button before the sub-task, not a row', () => {
  const opened: string[][] = []
  const tree = pane(EMPTY, ui, withLane('wt-2', 'review', { worktree: '/r/.worktrees/PROJ-1-wt-2' }), { open: cell => { opened.push(cell) } })
  expect(lines(tree).join('\n')).not.toContain('Review and stage')
  const eye = find(tree, node => node.type === 'Button' && node.props.key === 'open:PROJ-3')
  expect(eye).toHaveLength(1)
  ;(eye[0]!.props.onPress as () => void)()
  expect(opened).toEqual([['open', '-a', 'Visual Studio Code', '/r/.worktrees/PROJ-1-wt-2']])
  const reviewed: string[] = []
  const reviewing = pane(EMPTY, ui, withLane('wt-2', 'review', { worktree: '/r/.worktrees/PROJ-1-wt-2' }), { review: worktree => { reviewed.push(worktree) } })
  ;(find(reviewing, node => node.type === 'Button' && node.props.key === 'open:PROJ-3')[0]!.props.onPress as () => void)()
  expect(reviewed).toEqual(['/r/.worktrees/PROJ-1-wt-2'])
})

test('the ticket, the sub-tasks and the PR numbers are links', () =>
  expect(links(pane(EMPTY, ui, VIEW))).toEqual([
    'https://example.atlassian.net/browse/PROJ-1',
    'https://example.atlassian.net/browse/PROJ-2',
    'https://github.com/o/r/pull/41',
    'https://example.atlassian.net/browse/PROJ-3',
  ]))

test('nothing but the tree: no call box, no branches, no codes', () => {
  const lane = lines(pane(fold(SCENARIOS[9]), uiTerminal, VIEW)).join('\n')
  for (const hidden of ['Your call', 'S1·1', 'S2·1', 'PROJ-1-wt-1', 'session', 'base main']) expect(lane).not.toContain(hidden)
})

test('a waiting PR is dim, a dropped one is gone', () => {
  const registry = { ...REGISTRY, lanes: [...REGISTRY.lanes, laneOf('wt-3', 'S1·2', 'PROJ-2', 'pending', { dependsOn: ['wt-2'] })] }
  const tree = pane(EMPTY, uiTerminal, { ...VIEW, registry })
  expect(lines(tree)).toContain('│ └── \uf252  Remove the config docs')
  expect(lines(pane(EMPTY, uiTerminal, withLane('wt-2', 'dropped')))).not.toContain('  └── \uf0e3  Wt 2')
})

test('there are no Build, Ship or Verify stages above the PRs', () => {
  const lane = lines(pane(EMPTY, uiTerminal, VIEW)).join('\n')
  expect(lane).not.toContain('Build')
  expect(lane).not.toContain('Ship')
})

test('a PR lists its children in order: rules, checks, approvals, comments, then its criteria', () => {
  const url = 'https://github.com/o/r/pull/41'
  const registry = {
    ...REGISTRY,
    plan: { ...REGISTRY.plan!, prs: REGISTRY.plan!.prs.slice(0, 1).map(row => ({ ...row, rules: ['Config is gone'] })), done: [{ criterion: 'Nothing reads it', by: 'forge', subTask: 'PROJ-2' }] },
    lanes: REGISTRY.lanes.slice(0, 1).map(lane => ({ ...lane, state: 'building', prUrl: url })),
  } as never
  const signals = { [url]: { ci: 'running', checks: { passed: 3, total: 5 }, review: null, reviewers: [{ login: 'sam', review: 'approved' }, { login: 'kim', review: 'pending' }], conflicts: false, draft: false, state: 'open', additions: 1, deletions: 1, files: 1, openThreads: 2 } }
  const titles = lines(pane(EMPTY, uiTerminal, { ...VIEW, registry }, { signals: signals as never })).map(row => row.replace(/^[│├└─\s]*([\ue000-\uf8ff]\s+)?/u, ''))
  const order = ['Config is gone', 'Checks 3/5', 'Approvals 1/2', '\uf075  2', 'Nothing reads it']
  const positions = order.map(title => titles.findIndex(row => row.startsWith(title)))
  expect(positions.every(position => position >= 0)).toBe(true)
  expect([...positions].sort((first, second) => first - second)).toEqual(positions)
})

test('a ticket with no sub-tasks is its own work item: its stages sit directly under it', () => {
  const plan = { ...REGISTRY.plan!, prs: REGISTRY.plan!.prs.map(planRow => ({ ...planRow, subTask: 'PROJ-1' })) }
  const lane = lines(pane(EMPTY, uiTerminal, { ...VIEW, registry: { ...REGISTRY, plan } })).join('\n')
  expect(lane).toContain('├── \uf419  #41 Remove the config')
  expect(lane).not.toContain('readers 1/1')
  expect(lane.split('PROJ-1')).toHaveLength(2)
})

test('a PR row carries on-my-watch signals: whose move, checks, reviewers, size', () => {
  const url = 'https://github.com/o/r/pull/41'
  const registry = { ...REGISTRY, lanes: REGISTRY.lanes.map(lane => (lane.id === 'wt-1' ? { ...lane, state: 'passed', prUrl: url } : lane)) }
  const signals = { [url]: { ci: 'passed', review: 'approved', reviewers: [{ login: 'sam', review: 'approved' }], conflicts: false, draft: false, state: 'open', additions: 90, deletions: 109, files: 17 } as const }
  const laneItem = lines(pane(EMPTY, uiTerminal, { ...VIEW, registry }, { signals: signals as never }))
  expect(laneItem.join('\n')).toContain('Ready to merge \uf15b  17 +90 −109')
  expect(laneItem.join('\n')).toContain('├── \uf00c  Checks')
  expect(laneItem.join('\n')).toContain('└─ \uf00c  Approvals 1/1')
})

test('waiting on: conflicts first, then changes, then ready, then who is asked', () => {
  const base: Signal = { ci: 'passed', review: null, reviewers: [], conflicts: false, draft: false, state: 'open', additions: 0, deletions: 0, files: 0 }
  expect(waitingOn({ ...base, conflicts: true, review: 'approved' })).toEqual(['Conflicts', 'failed'])
  expect(waitingOn({ ...base, review: 'approved' })).toEqual(['Ready to merge', 'done'])
  expect(waitingOn({ ...base, reviewers: [{ login: 'payments-team', review: 'pending' }] })).toEqual(['Waiting on payments-team', 'muted'])
  expect(waitingOn({ ...base, ci: 'failed', review: 'approved' })).toEqual(['Checks failing', 'failed'])
})

test('gh output reads into a signal', () => {
  const stateItem = parseSignal(JSON.stringify({
    reviewDecision: 'APPROVED', latestReviews: [{ author: { login: 'sam' }, state: 'APPROVED' }],
    reviewRequests: [{ slug: 'payments-team' }], statusCheckRollup: [{ status: 'COMPLETED', conclusion: 'SUCCESS' }],
    mergeable: 'MERGEABLE', isDraft: false, closed: false, additions: 3, deletions: 1, changedFiles: 2,
  }), read)
  expect(stateItem).toMatchObject({ ci: 'passed', review: 'approved', state: 'open', files: 2 })
  expect(stateItem?.reviewers).toEqual([{ login: 'sam', review: 'approved' }, { login: 'payments-team', review: 'pending' }])
  const check = (raw: unknown) => read('github', 'check', raw)
  expect(ciOf([{ status: 'IN_PROGRESS' }], check)).toBe('running')
  expect(ciOf([{ status: 'COMPLETED', conclusion: 'FAILURE' }], check)).toBe('failed')
})

test('a vendor value with no meaning in states.json is named on the PR row, not guessed', () => {
  const state = parseSignal(JSON.stringify({ statusCheckRollup: [{ conclusion: 'BRAND_NEW' }], closed: false }), read)
  expect(state).toMatchObject({ ci: 'unmapped', unmapped: ['BRAND_NEW'] })
  expect(waitingOn(state!)).toEqual(['No meaning for BRAND_NEW in states.json', 'you'])
})

test('the editor opens the whole worktree as a project, never one file', () => {
  expect(editorCommand('/w/x')).toEqual(['open', '-a', 'Visual Studio Code', '/w/x'])
  expect(editorCommand('/w/x', 'cursor')).toEqual(['open', '-a', 'Cursor', '/w/x'])
  expect(editorCommand('/w/x', 'idea')).toEqual(['open', '-a', 'IntelliJ IDEA', '/w/x'])
  expect(editorCommand('/w/x', 'code -n {path}')).toEqual(['code', '-n', '/w/x'])
  expect(editorCommand('/w/x', 'none')).toBeNull()
})

test('the tracker draws on both tables', () => {
  for (const unit of [ui, uiTerminal]) expect(() => pane(EMPTY, unit, withLane('wt-2', 'stopped'))).not.toThrow()
})

const COMMON = '/repo/.git'
const serve = (on: On, files: Record<string, { mtimeMs: number; text: string }>, branch = 'main') => {
  on('process.run', (_, event) => {
    const argumentList = event.argv.join(' ')
    const stdout = argumentList.includes('git-common-dir') ? `${COMMON}\n` : argumentList.includes('show-current') ? `${branch}\n` : ''
    return { value: { exitCode: 0, stdout, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  on('session.repo', () => ({ value: { root: '/repo', remote: 'git@github.com:o/r.git', internal: false, name: 'o/r', id: 'o/r' } }))
  on('fs.list', () => ({ value: Object.keys(files).map(name => ({ name, kind: 'file', size: 1, mtimeMs: 1, isLink: false })) }))
  on('fs.stat', (_, event) => ({ value: { kind: 'file', size: 1, mtimeMs: files[event.path.split('/').at(-1)!]!.mtimeMs, isLink: false } }))
  on('fs.read', (_, event) => ({ value: files[event.path.split('/').at(-1)!]!.text }))
}
const json = (view: View) => JSON.stringify(view.registry)

test('a session opened where a run is in flight opens nothing until forge is started, with no toast or status text', async ($, on) => {
  const seen = watch(on)
  engineStart(on)
  serve(on, { 'PROJ-1.json': { mtimeMs: 1, text: json(withLane('wt-2', 'review')) } })
  await $.session.start({ cwd: '/repo', surface: 'desktop', isInteractive: true })
  expect(seen.opened).toEqual([])
  expect(seen.toasts).toEqual([])
  expect(seen.status).toEqual([])
})

test('naming a ticket forge runs opens the pane once, so a closed pane stays closed', async ($, on) => {
  const seen = watch(on)
  engineStart(on)
  passPrompts(on)
  serve(on, { 'PROJ-1.json': { mtimeMs: 1, text: json(withLane('wt-2', 'review')) } })
  await $.session.start({ cwd: '/repo', surface: 'terminal', isInteractive: true })
  await $.prompt.submit({ text: 'carry on with PROJ-77' } as never)
  expect(seen.opened).toEqual([])
  await workOn($)
  await workOn($)
  expect(seen.opened).toEqual(['forge'])
})

test('a session working inside the run opens nothing', async ($, on) => {
  const seen = watch(on)
  engineStart(on)
  serve(on, { 'PROJ-1.json': { mtimeMs: 1, text: json(VIEW) } }, 'PROJ-1-wt-2')
  await $.session.start({ cwd: '/repo', surface: 'desktop', isInteractive: true })
  expect(seen.opened).toEqual([])
})

test('a finished run, or none, opens nothing', async ($, on) => {
  const seen = watch(on)
  engineStart(on)
  const done = { ...REGISTRY, plan: { prs: REGISTRY.plan!.prs.slice(0, 1) }, lanes: REGISTRY.lanes.slice(0, 1) }
  serve(on, { 'PROJ-1.json': { mtimeMs: 1, text: JSON.stringify(done) } })
  await $.session.start({ cwd: '/repo', surface: 'desktop', isInteractive: true })
  expect(seen.opened).toEqual([])
})

test('a conductor outside any repo reads the run from the home folder', async ($, on) => {
  const seen = watch(on)
  engineStart(on)
  mock.env(on, { HOME: '/home/me' })
  on('process.run', () => ({ value: { exitCode: 128, stdout: '', stderr: 'not a git repository', isStdoutTruncated: false, isStderrTruncated: false } }))
  on('session.cwd', () => ({ value: '/w' }))
  const registry = { ...withLane('wt-2', 'review').registry }
  registry.lanes = registry.lanes.map(lane => ({ ...lane, repo: '/w/shared/aws', prUrl: `https://github.com/c/aws/pull/${lane.prNumber ?? 0}` }))
  const files = { 'PROJ-1.json': { mtimeMs: 1, text: JSON.stringify(registry) } }
  const listed: string[] = []
  on('fs.list', (_, event) => { listed.push(event.path); return { value: Object.keys(files).map(name => ({ name, kind: 'file', size: 1, mtimeMs: 1, isLink: false })) } })
  on('fs.stat', () => ({ value: { kind: 'file', size: 1, mtimeMs: 1, isLink: false } }))
  on('fs.read', () => ({ value: files['PROJ-1.json'].text }))
  passPrompts(on)
  await $.session.start({ cwd: '/w', surface: 'desktop', isInteractive: true })
  await workOn($)
  expect(listed).toEqual(['/home/me/.forge', '/home/me/.claude/forge'])
  expect(seen.opened).toEqual(['forge'])
  const mounted = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(lines(await mounted.drawn()).join('\n')).toContain('Review and stage the change')
  await mounted.unmount()
})

test('a PR reaching review sends one notification in plain words, and no toast', async ($, on) => {
  const seen = watch(on)
  const notified: string[] = []
  on('ui.notify', (_, event) => { notified.push(event.text); return { value: { isSent: true, channel: 'terminal_bell' } } })
  engineStart(on)
  const clock = mock.clock(on)
  const files = { 'PROJ-1.json': { mtimeMs: 1, text: json(VIEW) } }
  serve(on, files)
  passPrompts(on)
  await $.session.start({ cwd: '/repo', surface: 'desktop', isInteractive: true })
  await workOn($)
  files['PROJ-1.json'] = { mtimeMs: 2, text: json(withLane('wt-2', 'review')) }
  await clock.advance(5000)
  expect(notified).toEqual(['Wt 2 is ready for your review.'])
  await clock.advance(5000)
  expect(notified).toHaveLength(1)
  expect(seen.toasts).toEqual([])
  const mounted = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(lines(await mounted.drawn()).join('\n')).toContain('Review and stage the change')
  await mounted.unmount()
})

test('a building change lists its rules under its own row, one level in, ticked off as it goes', () => {
  const plan = { ...REGISTRY.plan!, prs: REGISTRY.plan!.prs.map((planRow, index) => (index === 0 ? { ...planRow, name: 'quantity rule', rules: ['When a, then b.', 'When c, then d.', 'When e, then f.'] } : planRow)) }
  const lanes = REGISTRY.lanes.map((lane, index) => (index === 0 ? { ...lane, state: 'building', rules: { done: [0], now: 1 } } : lane))
  const laneItem = lines(pane(EMPTY, uiTerminal, { ...VIEW, registry: { ...REGISTRY, plan, lanes } }))
  const at = laneItem.findIndex(item => item.includes('quantity rule 1/3'))
  expect(at).toBeGreaterThan(0)
  const indent = (item: string) => item.search(/─ [\ue000-\uf8ff]/)
  const rules = laneItem.slice(at + 1, at + 4)
  expect(rules.map(item => item.slice(indent(item)))).toEqual(['─ \uf00c  When a, then b.', '─ \uf042  When c, then d.', '─ \uf10c  When e, then f.'])
  expect(rules.every(item => indent(item) > indent(laneItem[at]!))).toBe(true)
})

const testedPlan = (tests: string[][]) => ({ ...REGISTRY.plan!, prs: REGISTRY.plan!.prs.map((planRow, index) =>
  (index === 0 ? { ...planRow, name: 'quantity rule', rules: ['When a, then b.', 'When c, then d.'], tests } : planRow)) })
const laneIn = (state: string) => REGISTRY.lanes.map((lane, index) => (index === 0 ? { ...lane, state, rules: { done: [0, 1], now: null } } : lane))

test("a rule's tests sit folded under it with their last outcome, and a failing test fails the rule and opens it", () => {
  const plan = testedPlan([['Quantity.Allows_b'], ['Quantity.Blocks_d', 'Quantity.Logs_d']])
  const tests = { 'S1·1': { 'Shop.Quantity.Allows_b': { outcome: 'passed', at: 1, agent: null }, 'Shop.Quantity.Blocks_d': { outcome: 'failed', at: 1, agent: 'agent-7' } } }
  const view = { ...VIEW, registry: { ...REGISTRY, plan, lanes: laneIn('building') }, tests }
  const lane = lines(pane(EMPTY, uiTerminal, view)).join('\n')
  expect(lane).toContain('quantity rule 1/2')
  expect(lane).toContain(' \uf00c  When a, then b.')
  expect(lane).not.toContain('Allows b')
  expect(lane).toContain(' \uf00d  When c, then d.')
  expect(lane).toContain(' \uf00d  Blocks d')
  expect(lane).toContain(' \uf10c  Logs d')
  expect(lane).toContain('Not run yet')
})

test('a failing test shows its rule even once the change has left building; passing ones do not', () => {
  const plan = testedPlan([['Quantity.Allows_b'], ['Quantity.Blocks_d']])
  const failing = { 'S1·1': { 'Quantity.Blocks_d': { outcome: 'failed', at: 1, agent: null } } }
  const passing = { 'S1·1': { 'Quantity.Blocks_d': { outcome: 'passed', at: 1, agent: null } } }
  const drawn = (tests: unknown) => lines(pane(EMPTY, uiTerminal, { ...VIEW, registry: { ...REGISTRY, plan, lanes: laneIn('open') }, tests } as never)).join('\n')
  expect(drawn(failing)).toContain(' \uf00d  When c, then d.')
  expect(drawn(passing)).not.toContain('When c, then d.')
})

test('a building rule shows its Gherkin scenario under its title', () => {
  const steps = [['Given a basket', 'When b happens', 'And c happens', 'Then d holds']]
  const plan = { ...REGISTRY.plan!, prs: REGISTRY.plan!.prs.map((planRow, index) => (index === 0 ? { ...planRow, name: 'quantity rule', rules: ['When a, then b.'], steps } : planRow)) }
  const lanes = REGISTRY.lanes.map((lane, index) => (index === 0 ? { ...lane, state: 'building', rules: { done: [], now: 0 } } : lane))
  const laneItem = lines(pane(EMPTY, uiTerminal, { ...VIEW, registry: { ...REGISTRY, plan, lanes } })).join('\n')
  const at = ['When a, then b.', 'Given a basket', 'When b happens', 'And c happens', 'Then d holds'].map(text => laneItem.indexOf(text))
  expect(at.every(index => index >= 0)).toBe(true)
  expect([...at].sort((first, second) => first - second)).toEqual(at)
})

test('no change building, no rules listed', () =>
  expect(lines(pane(EMPTY, uiTerminal, VIEW)).some(item => item.includes(' rules'))).toBe(false))

test('a sub-task with no pull request shows, and holds Implement open and Verify back until it is done', () => {
  const plan = { ...REGISTRY.plan!, prs: REGISTRY.plan!.prs.slice(0, 1), tasks: [{ key: 'PROJ-9', title: 'Archive the pipeline', status: 'open' }] }
  const registry = { ...REGISTRY, plan, lanes: REGISTRY.lanes.slice(0, 1), deploy: { [REGISTRY.plan!.prs[0]!.subTask]: { testing: 'done', acceptance: 'done', production: 'done' } } } as never
  const lane = lines(pane(EMPTY, uiTerminal, { ...VIEW, registry })).join('\n')
  expect(lane).toContain('PROJ-9 Archive the pipeline')
  expect(lane).toContain('\uf407  0')
  expect(lane).not.toContain('Verify 0 of')
  const doneReg = { ...(registry as object), plan: { ...plan, tasks: [{ key: 'PROJ-9', title: 'Archive the pipeline', status: 'Done' }] } } as never
  expect(lines(pane(EMPTY, uiTerminal, { ...VIEW, registry: doneReg, states: STATES })).join('\n')).toContain('No done criteria yet')
})

test('a held pull request waits and says why, not amber', () => {
  const plan = { ...REGISTRY.plan!, prs: REGISTRY.plan!.prs.map((planRow, index) => (index === 1 ? { ...planRow, hold: 'Wait for the platform team' } : planRow)) }
  const lane = lines(pane(EMPTY, uiTerminal, { ...VIEW, registry: { ...REGISTRY, plan } })).join('\n')
  expect(lane).toContain('\uf256  Wait for the platform team')
})

test('an old call card stops asking once the registry moves past it', () => {
  const asked = apply({ ...EMPTY, ticket: 'PROJ-1' }, { ticket: 'PROJ-1', lane: 'wt-1 · S1·1', kind: 'finding', state: 'stopped', needsYou: true, title: 'Conflicts', line: 'x' })
  const node = workItems(VIEW, asked).flatMap(sub => sub.prs).find(pullRequest => pullRequest.pr === 'S1·1')!
  expect(node.state).toBe('merged')
  expect(node.needsYou).toBe(false)
})

test('a done criterion with Gherkin steps shows Given, When, And, Then under its title, each keyword bold', () => {
  const steps = ['given every settlement since 16 Oct', 'When both legs are read from payments.payment', 'and the legacy view is the reference', 'Then each leg carries the invoice ID']
  const plan = { ...REGISTRY.plan!, done: [{ criterion: 'Both legs carry the invoice ID', by: 'forge', source: 'BigQuery', steps, subTask: 'PROJ-2' }] } as never
  const lane = lines(pane(EMPTY, uiTerminal, { ...VIEW, registry: { ...REGISTRY, plan } }, { folds: { 'PROJ-2:verify': true } } as never)).join('\n')
  const at = ['Given every', 'When both', 'And the legacy', 'Then each'].map(state => lane.indexOf(state))
  expect(at.every(index => index >= 0)).toBe(true)
  expect([...at].sort((first, second) => first - second)).toEqual(at)
  expect(lane).toContain('Forge checks it in BigQuery')
  const tree = pane(EMPTY, uiTerminal, { ...VIEW, registry: { ...REGISTRY, plan } }, { folds: { 'PROJ-2:verify': true } } as never)
  expect(find(tree, node => node.type === 'Text' && node.props.weight === 'bold').map(node => kids(node)[0])).toEqual(['Given', 'When', 'And', 'Then'])
})

test('a criterion written as by "user" is the person\'s, like "you"', () => {
  const plan = { ...REGISTRY.plan!, done: [{ criterion: 'The stacks are empty', by: 'user', source: 'AWS', how: 'look', subTask: 'PROJ-2' }] } as never
  const lane = lines(pane(EMPTY, uiTerminal, { ...VIEW, registry: { ...REGISTRY, plan } })).join('\n')
  expect(lane).toContain('The stacks are empty')
  expect(lane).not.toContain('Forge checks it in AWS')
})

test('nothing sits in a column at the right: every label is inline or under the title', () => {
  const plan = { ...REGISTRY.plan!, tasks: [{ key: 'PROJ-9', title: '[infra] Archive the pipeline', status: 'open' }] }
  const tree = pane(EMPTY, ui, { ...VIEW, registry: { ...REGISTRY, plan } })
  expect(JSON.stringify(tree)).not.toContain('"key":"right:')
  const lane = lines(pane(EMPTY, uiTerminal, { ...VIEW, registry: { ...REGISTRY, plan } })).join('\n')
  expect(lane).toContain('PROJ-9 Archive the pipeline \uf407  0')
  expect(lane).toContain('infra')
})

test('a title\'s [prefix] moves under it, and long words get break points on the desktop', () => {
  expect(splitPrefix('[aws-infra] Remove the stack folders')).toEqual({ prefix: 'aws-infra', rest: 'Remove the stack folders' })
  expect(splitPrefix('No prefix here')).toEqual({ rest: 'No prefix here' })
  expect(withBreakPoints('short-word')).toBe('short-word')
  expect(withBreakPoints('hosting-and-deployment-reviewers')).toBe('hosting-\u200Band-\u200Bdeployment-\u200Breviewers')
  expect(withBreakPoints('PinTerminalsSrvIamRoleArn')).toBe('Pin\u200BTerminals\u200BSrv\u200BIam\u200BRole\u200BArn')
})

test('a step opens and folds on the person\'s toggle', () => {
  const closed = lines(pane(EMPTY, uiTerminal, VIEW, { folds: { 'PROJ-2': false } } as never))
  expect(closed).not.toContain('│ ├─ \uf042  Build · \uf126  1/2')
  expect(lines(pane(EMPTY, uiTerminal, VIEW)).join('\n')).toContain('│ ├── \uf419  #41 Remove the config')
})

test('a step with a failure inside opens', () => {
  const plan = { ...REGISTRY.plan!, done: [{ criterion: 'The stacks are empty', by: 'forge', source: 'AWS', how: 'look', subTask: 'PROJ-2' }] } as never
  const registry = { ...REGISTRY, plan, verify: { 0: 'failed' } } as never
  expect(lines(pane(EMPTY, uiTerminal, { ...VIEW, registry })).join('\n')).toContain('└── \uf00d  The stacks are empty')
})

test('a merged pull request shows no checks, reviewers or size', () => {
  const url = 'https://github.com/o/r/pull/41'
  const registry = { ...REGISTRY, lanes: REGISTRY.lanes.map(lane => (lane.id === 'wt-1' ? { ...lane, prUrl: url } : lane)) }
  const signals = { [url]: { ci: 'passed', review: 'approved', reviewers: [], conflicts: false, draft: false, state: 'merged', additions: 1, deletions: 2, files: 3 } }
  expect(lines(pane(EMPTY, uiTerminal, { ...VIEW, registry }, { signals: signals as never })).join('\n')).not.toContain('\uf15b  3')
})

test('on the terminal a ticket key is a button that opens its URL, and no Link draws the URL after it', () => {
  const opened: string[][] = []
  const tree = pane(EMPTY, uiTerminal, VIEW, { open: cell => { opened.push(cell) } })
  expect(links(tree)).toEqual([])
  const key = find(tree, node => node.type === 'Button' && node.props.key === 'ref:row:PROJ-1')
  expect(key).toHaveLength(1)
  ;(key[0]!.props.onPress as () => void)()
  expect(opened).toEqual([['open', 'https://example.atlassian.net/browse/PROJ-1']])
})

test('on the desktop a folding row has a chevron that folds it', () => {
  const folded: [string, boolean][] = []
  const chevron = find(pane(EMPTY, ui, VIEW, { toggle: (key, open) => { folded.push([key, open]) } }), node => node.type === 'Button' && String(node.props.key).startsWith('chevron:'))
  expect(chevron.length).toBeGreaterThan(0)
  ;(chevron[0]!.props.onPress as () => void)()
  expect(folded).toHaveLength(1)
})

test('a closed pull request waits on nobody and is red', () => {
  const base: Signal = { ci: 'passed', review: null, reviewers: [], conflicts: false, draft: false, state: 'closed', additions: 0, deletions: 0, files: 0 }
  expect(waitingOn(base)).toEqual(['Closed', 'failed'])
})

test('a closed pull request row carries the failed cross, not the lane state', () => {
  const url = 'https://github.com/o/r/pull/41'
  const registry = { ...REGISTRY, lanes: REGISTRY.lanes.map(lane => (lane.id === 'wt-1' ? { ...lane, state: 'passed', prUrl: url } : lane)) }
  const signals = { [url]: { ci: 'passed', review: null, reviewers: [], conflicts: false, draft: false, state: 'closed', additions: 0, deletions: 0, files: 0 } as const }
  const laneItem = lines(pane(EMPTY, uiTerminal, { ...VIEW, registry }, { signals: signals as never })).join('\n')
  expect(laneItem).toContain(' \uf4dc  #41')
  expect(laneItem).not.toContain('✓ #41')
})

test("the ticket's [prefix] is dropped from the header, which keeps only the title", () => {
  const registry = { ...REGISTRY, plan: { ...REGISTRY.plan!, parent: { key: 'PROJ-1', title: '[Payment Events] Retire the old card readers' } } }
  const lane = lines(pane(EMPTY, uiTerminal, { ...VIEW, registry })).join('\n')
  expect(lane).toContain('Retire the old card readers')
  expect(lane).not.toContain('Payment Events')
})

test('on the desktop a closed pull request says Closed in a danger tag', () => {
  const url = 'https://github.com/o/r/pull/41'
  const registry = { ...REGISTRY, lanes: REGISTRY.lanes.map(lane => (lane.id === 'wt-1' ? { ...lane, state: 'passed', prUrl: url } : lane)) }
  const signals = { [url]: { ci: null, review: null, reviewers: [], conflicts: false, draft: false, state: 'closed', additions: 0, deletions: 0, files: 0 } as const }
  const tag = find(pane(EMPTY, ui, { ...VIEW, registry }, { signals: signals as never }), node => String(node.props.key).startsWith('closed:'))
  expect(tag).toHaveLength(1)
  expect(text(tag[0])).toContain('Closed')
})

test('on the desktop a folding row shows no chevron until hovered', () => {
  const tree = pane(EMPTY, ui, VIEW, {})
  expect(find(tree, node => node.type === 'Box' && String(node.props.key).startsWith('fold:') && node.props.display === 'flex')).toHaveLength(0)
})

test('a closed pull request does not turn its step red', () => {
  const url = 'https://github.com/o/r/pull/41'
  const registry = { ...REGISTRY, lanes: REGISTRY.lanes.map(lane => (lane.id === 'wt-1' ? { ...lane, state: 'passed', prUrl: url } : lane)) }
  const signals = { [url]: { ci: null, review: null, reviewers: [], conflicts: false, draft: false, state: 'closed', additions: 0, deletions: 0, files: 0 } as const }
  const laneItem = lines(pane(EMPTY, uiTerminal, { ...VIEW, registry }, { signals: signals as never }))
  expect(laneItem).toContain('├─ \uf042  PROJ-2 Remove config \uf407  0/2')
  expect(laneItem.join('\n')).toContain(' \uf4dc  #41 Remove the config')
})

test('every row tints under the pointer, the header included', () => {
  const tree = pane(EMPTY, ui, VIEW)
  const row = (key: string) => find(tree, node => node.type === 'Box' && node.props.key === `row:${key}`)[0]!
  expect(row('PROJ-1').props.hover).toBeDefined()
  expect(row('PROJ-2').props.hover).toBeDefined()
})

test("in the terminal a row's second line keeps its tree edge: the trunk continues under it", () => {
  const plan = { ...REGISTRY.plan!, tasks: [{ key: 'PROJ-9', title: '[infra] Archive the pipeline', status: 'open' }] }
  const tree = pane(EMPTY, uiTerminal, { ...VIEW, registry: { ...REGISTRY, plan } })
  const trunks = find(tree, node => node.type === 'Text' && String(node.props.key).startsWith('detail-trunk:')).map(node => String(kids(node)[0]))
  expect(trunks.length).toBeGreaterThan(0)
  expect(trunks.every(trunk => /^[│ \n]+$/u.test(trunk) && trunk.includes('\n'))).toBe(true)
})

const URL = 'https://github.com/o/r/pull/41'
type Row = { key: string; mtimeMs: number; registry: unknown; facts: Record<string, unknown>; live: string[]; refreshAt: number | null }
const row = (registry: unknown, facts: Record<string, unknown> = {}): Row => ({ key: 'PROJ-1', mtimeMs: 1, registry, facts, live: [], refreshAt: null })
const withUrl = { ...REGISTRY, lanes: REGISTRY.lanes.map(lane => (lane.id === 'wt-1' ? { ...lane, prUrl: URL, repo: '/w/payments-api' } : lane)) }

const store = (on: On, rows: Row[], options: { events?: unknown[]; gh?: string; settings?: string } = {}) => {
  const calls: [string, Record<string, unknown> | undefined][] = []
  let told = false
  on('mcp.call', (_, event) => {
    calls.push([event.tool, event.args])
    const out = event.tool === 'run_stamps' ? rows.map(row => ({ key: row.key, mtimeMs: row.mtimeMs })) : event.tool === 'status' ? rows.find(row => row.key === (event.args as { key: string }).key) : event.tool === 'events_take' ? (told ? [] : (told = true, options.events ?? [])) : event.tool === 'jira_get' ? { items: {} } : event.tool === 'poll_now' ? { reads: 1 } : null
    return { value: { content: [{ type: 'text', text: JSON.stringify(out) }], isError: false } } as never
  })
  on('process.run', (_, event) => {
    const argumentList = event.argv.join(' ')
    const stdout = argumentList.includes('git-common-dir') ? `${COMMON}\n` : argumentList.includes('show-current') ? 'main\n' : event.argv[0] === 'gh' ? options.gh ?? '' : ''
    return { value: { exitCode: event.argv[0] === 'gh' && !options.gh ? 1 : 0, stdout, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  on('session.repo', () => ({ value: { root: '/w', remote: 'git@github.com:o/r.git', internal: false, name: 'o/r', id: 'o/r' } }))
  on('fs.read', (_, event) => {
    if (options.settings && event.path.endsWith('settings.json')) return { value: options.settings }
    throw new Error('no such file')
  })
  on('fs.list', () => ({ value: [] }))
  return calls
}
const factsPut = (calls: [string, Record<string, unknown> | undefined][]) => calls.filter(([track]) => track === 'facts_put').map(([, first]) => first)

test('the pane draws the runs the forge store holds', async ($, on) => {
  watch(on)
  engineStart(on)
  mock.clock(on)
  store(on, [row(withUrl)])
  passPrompts(on)
  await $.session.start({ cwd: '/w', surface: 'desktop', isInteractive: true })
  await workOn($)
  const mounted = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(lines(await mounted.drawn()).join('\n')).toContain('Remove config')
  await mounted.unmount()
})

test('a deploy fact in the store draws under its merged PR', async ($, on) => {
  watch(on)
  engineStart(on)
  mock.clock(on)
  const facts = { [URL]: { teamcity: { facet: { tracks: [{ env: { testing: { state: 'done' }, production: { state: 'pending' } } }] }, readAt: 1, ok: true, why: null } } }
  store(on, [row(withUrl, facts)])
  passPrompts(on)
  await $.session.start({ cwd: '/w', surface: 'terminal', isInteractive: true })
  await workOn($)
  const mounted = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(lines(await mounted.drawn()).join('\n')).toContain(' \uf00c  Test')
  await mounted.unmount()
})

test('a session never reads GitHub or TeamCity itself: it tells the shared forge server it is alive, and the server reads', async ($, on) => {
  watch(on)
  engineStart(on)
  const clock = mock.clock(on)
  on('session.id', () => ({ value: 'session-1' }))
  on('session.cwd', () => ({ value: '/w' }))
  const calls = store(on, [row(withUrl)], { gh: '{}' })
  await $.session.start({ cwd: '/w', surface: 'desktop', isInteractive: true })
  await clock.advance(30_000)
  expect(factsPut(calls)).toEqual([])
  expect(calls.some(([tool]) => tool === 'lease')).toBe(false)
  expect(calls).toContainEqual(['session_seen', expect.objectContaining({ id: 'session-1', cwd: '/w' })])
})


test('an event the shared server holds is one OS notification, taken so no other session tells it again', async ($, on) => {
  const notified: string[] = []
  watch(on)
  engineStart(on)
  on('ui.notify', (_, event) => { notified.push(event.text); return { value: { isSent: true, channel: 'terminal_bell' } } })
  const clock = mock.clock(on)
  const calls = store(on, [row(withUrl)], { events: [{ id: 3, run: 'PROJ-1', kind: 'deploy', text: 'Remove the config is live in production.' }] })
  await $.session.start({ cwd: '/w', surface: 'desktop', isInteractive: true })
  await clock.advance(30_000)
  expect(notified).toEqual(['Remove the config is live in production.'])
  expect(calls.filter(([tool]) => tool === 'events_take').length).toBeGreaterThan(1)
})

test('an event turned off for the terminal is not told, and the others still are', async ($, on) => {
  const notified: string[] = []
  watch(on)
  engineStart(on)
  on('ui.notify', (_, event) => { notified.push(event.text); return { value: { isSent: true, channel: 'terminal_bell' } } })
  const clock = mock.clock(on)
  store(on, [row(withUrl)], { settings: '{"muted":{"terminal":["deploy"]}}', events: [{ id: 3, run: 'PROJ-1', kind: 'deploy', text: 'Live in production.' }, { id: 4, run: 'PROJ-1', kind: 'comment', text: '1 new review comment.' }] })
  await $.session.start({ cwd: '/w', surface: 'desktop', isInteractive: true })
  await clock.advance(30_000)
  expect(notified).toEqual(['1 new review comment.'])
})

test('forge_pane opens at once and asks the shared server to read now, in any session', async ($, on) => {
  watch(on)
  engineStart(on)
  mock.clock(on)
  const calls = store(on, [row(withUrl)])
  await $.session.start({ cwd: '/w', surface: 'desktop', isInteractive: true })
  await $.tool.call({ tool: 'mcp__forge__forge_pane' } as never)
  expect(calls.some(([tool]) => tool === 'poll_now')).toBe(true)
})

test('the pane goes on from the state files when the store is not running', async ($, on) => {
  const seen = watch(on)
  engineStart(on)
  mock.clock(on)
  on('mcp.call', () => { throw new Error('no server') })
  serve(on, { 'PROJ-1.json': { mtimeMs: 1, text: json(withLane('wt-2', 'review')) } })
  passPrompts(on)
  await $.session.start({ cwd: '/repo', surface: 'desktop', isInteractive: true })
  await workOn($)
  expect(seen.toasts).toEqual([])
  const mounted = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(lines(await mounted.drawn()).join('\n')).toContain('Review and stage the change')
  await mounted.unmount()
})

const testRunSession = (on: On, worktree: string, results: Record<string, string>) => {
  const registry = { ...REGISTRY, lanes: REGISTRY.lanes.map(lane => (lane.id === 'wt-2' ? { ...lane, worktree } : lane)) }
  const stored: unknown[] = []
  const commands: string[] = []
  const argvs: string[][] = []
  mock.env(on, { HOME: '/home/me' })
  on('session.cwd', () => ({ value: `${worktree}/src` }))
  on('session.repo', () => ({ value: { root: '/w', remote: 'git@github.com:o/r.git', internal: false, name: 'o/r', id: 'o/r' } }))
  on('mcp.call', (_, event) => {
    if (event.tool === 'tests_put') stored.push(event.args)
    const out = event.tool === 'run_stamps' ? [{ key: 'PROJ-1', mtimeMs: 1 }] : event.tool === 'status' ? row(registry) : null
    return { value: { content: [{ type: 'text', text: JSON.stringify(out) }], isError: false } } as never
  })
  on('process.run', (_, event) => {
    argvs.push([...event.argv])
    return { value: { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  on('fs.list', (_, event) => ({ value: Object.keys(results).filter(path => path.startsWith(`${event.path}/`))
    .map(path => ({ name: path.slice(event.path.length + 1), kind: 'file', size: 1, mtimeMs: Number.MAX_SAFE_INTEGER, isLink: false })) }))
  on('fs.read', (_, event) => {
    const text = results[event.path]
    if (text === undefined) throw new Error('no such file')
    return { value: text }
  })
  on('tool.call', { tool: 'Bash' } as never, ((_: unknown, event: { command: string }) => { commands.push(event.command); return { result: { stdout: 'ok' } } }) as never)
  return { stored, commands, argvs }
}

test("a test run inside a lane's worktree gets a reporter, and each outcome goes to the store under the lane's row", async ($, on) => {
  watch(on)
  engineStart(on)
  mock.clock(on)
  const folder = '/home/me/.forge/tests/toolu_9'
  const junit = '<testsuite><testcase classname="refunds" name="retries" /><testcase classname="refunds" name="gives up"><failure /></testcase></testsuite>'
  const session = testRunSession(on, '/w/.worktrees/PROJ-1-wt-2', { [`${folder}/0.xml`]: junit })
  await $.session.start({ cwd: '/w/.worktrees/PROJ-1-wt-2', surface: 'desktop', isInteractive: true })
  await $.tool.call({ tool: 'Bash', command: 'bun test refunds', tool_use_id: 'toolu_9' } as never)
  expect(session.commands).toEqual([`bun test --reporter=junit --reporter-outfile='${folder}/0.xml' refunds`])
  expect(session.stored).toEqual([{ key: 'PROJ-1', pr: 'S2·1', results: [
    { name: 'refunds.retries', outcome: 'passed' }, { name: 'refunds.gives up', outcome: 'failed' },
  ] }])
  expect(session.argvs).toContainEqual(['rm', '-rf', folder])
})

test('a command outside every lane, or one that runs no tests, passes through untouched', async ($, on) => {
  watch(on)
  engineStart(on)
  mock.clock(on)
  const session = testRunSession(on, '/w/.worktrees/PROJ-1-wt-2', {})
  await $.session.start({ cwd: '/w/.worktrees/PROJ-1-wt-2', surface: 'desktop', isInteractive: true })
  await $.tool.call({ tool: 'Bash', command: 'git status' } as never)
  expect(session.commands).toEqual(['git status'])
  expect(session.stored).toEqual([])
})

test('with no run, the pane shows each tracked item: the main one open with its children and PRs, the others folded, all in one tree with no chips', () => {
  const tracking = {
    site: 'https://acme.atlassian.net',
    items: {
      'PROJ-12': { key: 'PROJ-12', summary: 'Retire the card readers', type: 'story', status: 'In Progress', category: 'progress' },
      'PROJ-13': { key: 'PROJ-13', summary: 'Drop the flag', type: 'task', status: 'Done', category: 'done', parent: 'PROJ-12' },
      'PROJ-90': { key: 'PROJ-90', summary: 'Fix the receipt', type: 'bug', status: 'To Do', category: 'todo' },
    },
    pullRequests: { 'PROJ-13': [{ number: 41, title: 'PROJ-13 Drop the flag', state: 'merged', url: 'https://github.com/acme/acme-api/pull/41', repository: 'acme/acme-api' }] },
  }
  const tracked = { roots: ['PROJ-12', 'PROJ-90'], tracking, main: 'PROJ-12' }
  const lane = lines(pane(EMPTY, uiTerminal, undefined, { tracked, folds: { 'tracked:PROJ-13': true } })).join('\n')
  expect(lane).toContain('PROJ-12 Retire the card readers 1/1')
  expect(lane).toContain('PROJ-13 Drop the flag Done')
  expect(lane).toContain('acme-api #41 merged')
  expect(lane).toContain('PROJ-90 Fix the receipt')
  expect(find(pane(EMPTY, ui, undefined, { tracked }), node => node.type === 'Button' && node.props.label === 'PROJ-90')).toHaveLength(0)
  expect(rows(pane(EMPTY, ui, undefined, { tracked })).filter(row => row?.startsWith('PROJ-'))).toEqual([expect.stringContaining('PROJ-12'), expect.stringContaining('PROJ-90')])
})

test('open review threads count only unresolved, current ones, and checks count the passed ones', () => {
  const nodes = [{ isResolved: false, isOutdated: false }, { isResolved: true, isOutdated: false }, { isResolved: false, isOutdated: true }]
  expect(openThreadsOf(JSON.stringify({ data: { repository: { pullRequest: { reviewThreads: { nodes } } } } }))).toBe(1)
  expect(openThreadsOf('not json')).toBeUndefined()
  expect(checksOf([{ conclusion: 'SUCCESS' }, { conclusion: 'FAILURE' }], raw => read('github', 'check', raw))).toEqual({ passed: 1, total: 2 })
})

test('every last child in the desktop tree draws its line in a box with an in-flow width', () => {
  const tree = pane(fold(SCENARIOS[9]), ui, VIEW as never)
  const halves = find(tree, node => String(node.props.key ?? '').startsWith('corner-half:'))
  expect(halves.length).toBeGreaterThan(0)
  for (const half of halves) {
    const inFlow = kids(half).filter(isNode).filter(child => child.props.position !== 'absolute')
    expect(inFlow.some(child => Number(child.props.width) > 0)).toBe(true)
  }
})

test('every chevron in the desktop tree is a plain Button around a card Box, as the host spec sizes a button to its card', () => {
  const buttons = find(pane(EMPTY, ui, VIEW), node => node.type === 'Button' && String(node.props.key).startsWith('chevron:'))
  expect(buttons.length).toBeGreaterThan(0)
  for (const button of buttons) {
    expect(button.props.plain).toBe(true)
    expect(String(button.props.label)).toMatch(/^(Open|Close) /)
    const cards = kids(button).filter(isNode)
    expect(cards.map(card => card.type)).toEqual(['Box'])
    expect(cards[0]!.props.position).toBeUndefined()
    expect([cards[0]!.props.top, cards[0]!.props.left]).toEqual([undefined, undefined])
  }
})

test('no chevron Button holds a hidden filler Text, so the host has nothing to cut with a "…"', () => {
  const buttons = find(pane(EMPTY, ui, VIEW), node => node.type === 'Button' && String(node.props.key).startsWith('chevron:'))
  for (const button of buttons) expect(find(button, node => node.type === 'Text' && node.props.color === 'transparent')).toEqual([])
})

test('a work item key is medium weight in its type colour: the story green, its sub-tasks blue', () => {
  const keys = find(pane(EMPTY, ui, VIEW), node => String(node.props.key ?? '').startsWith('ref-text:'))
  const colourOf = (text: string) => keys.find(node => inline(node) === text)?.props
  expect(colourOf('PROJ-1')).toMatchObject({ weight: 'medium', color: mergeTokens().color.success })
  expect(colourOf('PROJ-2')).toMatchObject({ weight: 'medium', color: mergeTokens().color.info })
})

test('in the terminal a work item key is coloured by its type too', () => {
  const keys = find(pane(EMPTY, uiTerminal, VIEW), node => node.type === 'Button' && String(node.props.key ?? '').startsWith('ref:'))
  const colourOf = (label: string) => find(keys.find(node => node.props.label === label), node => node.type === 'Text')[0]?.props.color
  expect(colourOf('PROJ-1')).toBe(mergeTokens().color.success)
  expect(colourOf('PROJ-2')).toBe('suggestion')
})

test('a tree row draws no empty time column or action slot', () => {
  const tree = pane(EMPTY, ui, VIEW)
  expect(find(tree, node => String(node.props.key ?? '').startsWith('meta:'))).toHaveLength(0)
  expect(find(tree, node => String(node.props.key ?? '').startsWith('slot:')).length).toBeLessThanOrEqual(find(tree, node => String(node.props.key ?? '').startsWith('reveal:')).length)
})

test('when TeamCity does not answer, the PR flags it for you and shows no stale steps', () => {
  const facts = { [URL41]: { teamcity: { facet: { tracks: [{ env: { testing: { state: 'done' }, production: { state: 'done' } } }] }, readAt: 1, ok: false, why: 'unreachable' } } }
  const lane = lines(pane(EMPTY, uiTerminal, { ...VIEW, registry: merged41, facts } as never)).join('\n')
  expect(lane).toContain(' \uf0f3  TeamCity did not answer')
  expect(lane).not.toContain('Test')
  expect(lane).not.toContain('Production')
})

const planning = (registry: Record<string, unknown>): View => ({ ...VIEW, registry: { ...REGISTRY, ...registry } as never })

test('a missing piece being planned shows under the story with what is missing', () => {
  const gap = lines(pane(EMPTY, uiTerminal, planning({ gaps: { 0: { gap: 'The cart page still reads the old flag', state: 'planning' }, 1: { gap: 'Done already', state: 'planned' } } }))).join('\n')
  expect(gap).toContain('├── \uf042  Planning a missing piece')
  expect(gap).toContain('The cart page still reads the old flag')
  expect(gap).not.toContain('Done already')
  expect(gap).not.toContain('Plan ≡')
  expect(gap).not.toContain('Investigate')
})

test('the story row has no Refresh button and no last-read time', () => {
  const facts = deployFact([{ env: { testing: { state: 'done' } } }], { readAt: new Date(2026, 11, 17, 10, 42).getTime() / 1000 })
  const lane = lines(pane(EMPTY, uiTerminal, { ...VIEW, registry: merged41, facts } as never)).join('\n')
  expect(lane).not.toContain('Checked')
  expect(lane).not.toContain('Refresh')
  expect(lane).not.toContain('10:42')
  expect(lines(pane(EMPTY, uiTerminal, VIEW)).join('\n')).not.toContain('Checked')
})

test('on desktop each pipeline step has the icon of the kind TeamCity gives it, coloured by its status, with its status in words', () => {
  const facts = deployFact([{ env: { 'Build & Publish': { state: 'done', build: { number: '7' } }, 'Deploy to Testing': { state: 'queued' } }, kinds: { 'Build & Publish': 'build', 'Deploy to Testing': 'deploy' } }])
  const tree = pane(EMPTY, ui, { ...VIEW, registry: merged41, facts } as never)
  const alts = find(tree, node => typeof node.props?.alt === 'string').map(node => node.props.alt)
  expect(alts).toContain('Deploy')
  expect(alts).toContain('Building')
  const text = JSON.stringify(tree)
  expect(text).toContain('passed #7')
  expect(text).toContain('queued')
})

test('in the engine\'s own desktop drawing, every chevron Button holds its card Box, so the host sizes and tints it to the card', async ($, on) => {
  watch(on)
  engineStart(on)
  mock.clock(on)
  store(on, [row(withUrl, {})])
  passPrompts(on)
  await $.session.start({ cwd: '/w', surface: 'desktop', isInteractive: true })
  await workOn($)
  const mounted = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const buttons = find(await mounted.drawn(), node => node.type === 'Button' && String(node.props?.key ?? '').startsWith('chevron:'))
  expect(buttons.length).toBeGreaterThan(0)
  for (const button of buttons) expect(kids(button).filter(isNode).map(child => child.type)).toEqual(['Box'])
  await mounted.unmount()
})


test('in the engine\'s own desktop drawing, every chevron press target is its 8px glyph plus 4px on every side, 16px square, with the type icon outside it', async ($, on) => {
  watch(on)
  engineStart(on)
  mock.clock(on)
  store(on, [row(withUrl, {})])
  passPrompts(on)
  await $.session.start({ cwd: '/w', surface: 'desktop', isInteractive: true })
  await workOn($)
  const mounted = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const drawn = await mounted.drawn()
  const targets = find(drawn, node => node.type === 'Box' && String(node.props?.key ?? '').startsWith('chevron-target:'))
  expect(targets.length).toBeGreaterThan(0)
  for (const target of targets) {
    expect([target.props.width, target.props.height]).toEqual([2, 16 / 18])
    expect(find(target, node => node.type === 'Svg').map(svg => [svg.props.width, svg.props.height])).toEqual([[8, 8]])
  }
  for (const column of find(drawn, node => String(node.props?.key ?? '').startsWith('chevron-col:'))) {
    expect(find(column, node => String(node.props?.key ?? '').startsWith('leading:'))).toEqual([])
  }
  await mounted.unmount()
})

const iconOf = (tree: TreeNode, key: string): string | undefined =>
  tree.key === key ? tree.icon : tree.children.map(child => iconOf(child, key)).find(Boolean)

const closedOrMerged = (state: 'closed' | 'merged') =>
  ({ ci: null, review: null, reviewers: [], conflicts: false, draft: false, state, additions: 0, deletions: 0, files: 0 }) as never

test('every pull request state draws its own Veneer run-state icon', () => {
  for (const [state, run] of Object.entries(RUN_STATES)) expect([state, STATE_ICON[state as keyof typeof STATE_ICON]]).toEqual([state, run.icon])
})

test('a pull request GitHub reports merged shows the merged icon, and its sub-task never takes a pull request icon', () => {
  const url = 'https://github.com/o/r/pull/42'
  const registry = { ...REGISTRY, lanes: REGISTRY.lanes.map(lane => (lane.id === 'wt-2' ? { ...lane, state: 'approved', prNumber: 42, prUrl: url } : lane)) }
  const tree = ticketTree(EMPTY, { ...VIEW, registry }, 'vscode', { [url]: closedOrMerged('merged') })
  expect(iconOf(tree, 'S2·1')).toBe('merged')
  expect(['merged', 'closed']).not.toContain(iconOf(tree, 'PROJ-3'))
})

const jiraItem = (key: string, status: string, category: string, resolution?: string) =>
  ({ key, summary: key, type: 'task', status, category, ...(resolution ? { resolution } : {}) })

test('each sub-task and the story show their Jira state once Jira is read', () => {
  const jira = {
    'PROJ-1': jiraItem('PROJ-1', 'Resolved', 'done'),
    'PROJ-2': jiraItem('PROJ-2', 'Resolved', 'done'),
    'PROJ-3': jiraItem('PROJ-3', 'Closed', 'done', 'cancelled'),
  }
  const tree = ticketTree(EMPTY, { ...VIEW, jira })
  expect([iconOf(tree, 'PROJ-1'), iconOf(tree, 'PROJ-2'), iconOf(tree, 'PROJ-3')]).toEqual(['done', 'done', 'cancelled'])
  const inProgress = ticketTree(EMPTY, { ...VIEW, jira: { 'PROJ-2': jiraItem('PROJ-2', 'In Progress', 'progress') } })
  expect([iconOf(inProgress, 'PROJ-1'), iconOf(inProgress, 'PROJ-2')]).toEqual(['story', 'progress'])
})

test('a sub-task whose pull request fails keeps the failed icon whatever Jira says', () => {
  const registry = { ...REGISTRY, lanes: REGISTRY.lanes.map(lane => (lane.id === 'wt-2' ? { ...lane, state: 'failed' } : lane)) }
  const tree = ticketTree(EMPTY, { ...VIEW, registry, jira: { 'PROJ-3': jiraItem('PROJ-3', 'In Progress', 'progress') } })
  expect(iconOf(tree, 'PROJ-3')).toBe('fail')
})

test('a sub-task whose open pull request waits on you is not done, whatever Jira says', () => {
  const jira = { 'PROJ-2': jiraItem('PROJ-2', 'Resolved', 'done') }
  const waiting = ticketTree(EMPTY, { ...VIEW, registry: openChange, jira } as never, 'vscode', { [URL41]: threadsSignal(['open']) } as never)
  const settled = ticketTree(EMPTY, { ...VIEW, registry: openChange, jira } as never, 'vscode', { [URL41]: threadsSignal(['resolved']) } as never)
  expect([iconOf(waiting, 'PROJ-2'), iconOf(settled, 'PROJ-2')]).toEqual(['progress', 'done'])
})

test('a tracked item shows its Jira state: resolved is done, a resolution states.json calls cancelled is cancelled, and a resolved story drops its type icon', () => {
  const tracking = {
    site: 'https://acme.atlassian.net',
    items: {
      'PROJ-12': { key: 'PROJ-12', summary: 'Retire the card readers', type: 'story', status: 'Resolved', category: 'done' },
      'PROJ-13': { key: 'PROJ-13', summary: 'Drop the flag', type: 'task', status: 'Resolved', category: 'done', parent: 'PROJ-12' },
      'PROJ-14': { key: 'PROJ-14', summary: 'Keep the flag', type: 'task', status: 'Closed', category: 'done', resolution: 'cancelled', parent: 'PROJ-12' },
      'PROJ-15': { key: 'PROJ-15', summary: 'Log the flag', type: 'task', status: 'In Review', category: 'progress', parent: 'PROJ-12' },
    },
    pullRequests: {},
  }
  const tree = trackedTree('PROJ-12', tracking as never)
  expect([iconOf(tree, 'tracked:PROJ-12'), iconOf(tree, 'tracked:PROJ-13'), iconOf(tree, 'tracked:PROJ-14'), iconOf(tree, 'tracked:PROJ-15')])
    .toEqual(['done', 'done', 'cancelled', 'progress'])
})

test("a session whose ticket has no run yet shows that ticket first, never another run's tree under its title", () => {
  const tracking = {
    site: 'https://acme.atlassian.net',
    items: { 'PROJ-90': { key: 'PROJ-90', summary: 'Fix the receipt', type: 'bug', status: 'To Do', category: 'todo' } },
    pullRequests: {},
  }
  const state = { ...EMPTY, ticket: 'PROJ-77', title: 'Run the servers on the new image' }
  const shown = rows(pane(state, ui, undefined, { tracked: { roots: ['PROJ-90'], tracking } })).filter(row => row?.startsWith('PROJ-'))
  expect(shown).toEqual([expect.stringContaining('PROJ-77'), expect.stringContaining('PROJ-90')])
  expect(JSON.stringify(ticketTree(state, VIEW))).not.toContain('Run the servers on the new image')
})

test('each review thread comes out of GitHub with its author, first line, place, status and Copilot severity', () => {
  const nodes = [
    { isResolved: false, isOutdated: false, path: 'src/refunds/retry.ts', line: 12, comments: { nodes: [{ author: { login: 'sam' }, body: '\nRetry only on 503.\nNot on 500.', url: 'https://github.com/acme/acme-api/pull/41#discussion_r1', copilotCodeReviewSeverity: 'HIGH' }] } },
    { isResolved: true, isOutdated: false, comments: { nodes: [{ author: { login: 'kim' }, body: 'Fixed', url: 'https://github.com/acme/acme-api/pull/41#discussion_r2' }] } },
    { isResolved: false, isOutdated: true, comments: { nodes: [] } },
  ]
  expect(threadsOf(JSON.stringify({ data: { repository: { pullRequest: { reviewThreads: { nodes } } } } }))).toEqual([
    { status: 'open', author: 'sam', text: 'Retry only on 503.', url: 'https://github.com/acme/acme-api/pull/41#discussion_r1', path: 'src/refunds/retry.ts', line: 12, severity: 'high' },
    { status: 'resolved', author: 'kim', text: 'Fixed', url: 'https://github.com/acme/acme-api/pull/41#discussion_r2' },
    { status: 'outdated', author: '', text: '' },
  ])
})

test('the comments row lists every comment, open ones first, with its author and a link to its line', () => {
  const url = 'https://github.com/o/r/pull/41'
  const registry = { ...REGISTRY, lanes: REGISTRY.lanes.slice(0, 1).map(lane => ({ ...lane, state: 'approved', prUrl: url })) }
  const threads = [
    { status: 'resolved', author: 'kim', text: 'Fixed', url: `${url}#r2` },
    { status: 'open', author: 'sam', text: 'Retry only on 503.', url: `${url}#r1`, path: 'src/refunds/retry.ts', line: 12 },
  ]
  const signal = { ci: null, review: null, reviewers: [{ login: 'kim', review: 'approved' }], conflicts: false, draft: false, state: 'open', additions: 1, deletions: 1, files: 1, openThreads: 1, threads, pictures: { sam: 'data:image/png;base64,AAAA' } }
  const tree = ticketTree(EMPTY, { ...VIEW, registry }, 'vscode', { [url]: signal as never })
  const find = (node: TreeNode, key: string): TreeNode | undefined => node.key === key ? node : node.children.map(child => find(child, key)).find(Boolean)
  const comments = find(tree, 'S1·1:comments')!
  expect([comments.title, comments.count, comments.fold]).toEqual(['1 open comment', '1 resolved or outdated', { open: true }])
  expect(comments.children.map(row => [row.title, row.count, row.ref?.text, row.avatar?.login, row.avatar?.picture])).toEqual([
    ['Retry only on 503.', undefined, 'retry.ts:12', 'sam', 'data:image/png;base64,AAAA'],
    ['Fixed', undefined, 'comment', 'kim', undefined],
  ])
  const drawn = JSON.stringify(pane(EMPTY, ui, { ...VIEW, registry }, { signals: { [url]: signal as never }, folds: { 'S1·1': true, 'S1·1:comments': true } }))
  expect(drawn).toContain('data:image/png;base64,AAAA')
})

test('a new session that names no ticket draws no stored run, even when the store holds one', async ($, on) => {
  watch(on)
  engineStart(on)
  mock.clock(on)
  store(on, [row(withUrl)])
  await $.session.start({ cwd: '/w', surface: 'desktop', isInteractive: true })
  const mounted = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const drawn = lines(await mounted.drawn()).join('\n')
  expect(drawn).not.toContain('Remove config')
  expect(drawn).toContain('No forge run in this session')
  await mounted.unmount()
})

test("a sub-task row and the header show Jira's own summary and type once Jira is read, never the plan's prefixed text", () => {
  const registry = { ...REGISTRY, plan: { ...REGISTRY.plan!, parent: { key: 'PROJ-1', title: 'PROJ-1 Old title', type: 'story' as const } } }
  const jira = {
    'PROJ-1': { key: 'PROJ-1', summary: '[Widget] Retire the old card readers', type: 'bug', status: 'Open', category: 'todo' },
    'PROJ-3': { key: 'PROJ-3', summary: 'Remove the scope', type: 'task', status: 'Open', category: 'todo' },
  }
  const tree = ticketTree(EMPTY, { ...VIEW, registry, jira })
  expect([tree.title, tree.type]).toEqual(['Retire the old card readers', 'bug'])
  const row = tree.children.find(child => child.key === 'PROJ-3')!
  expect([row.title, row.note]).toEqual(['Remove the scope', undefined])
})

test("a run's own sub-tasks never show again as separate roots beside its tree", () => {
  const tracking = { site: 'https://acme.atlassian.net', items: {}, pullRequests: {} }
  const drawn = pane({ ...EMPTY, ticket: 'PROJ-1' }, ui, VIEW, { tracked: { roots: ['PROJ-3', 'PROJ-90'], tracking } })
  const keys = find(drawn, node => String(node.props.key ?? '').startsWith('row:')).map(node => String(node.props.key))
  expect(keys.filter(key => key.includes('tracked:PROJ-3'))).toEqual([])
  expect(keys.some(key => key.includes('tracked:PROJ-90'))).toBe(true)
  expect(keys.some(key => key.endsWith('PROJ-3'))).toBe(true)
})

const LANE_STATES = [...Object.keys(RUN_STATES), 'dropped']
const shapeProblems = (tree: unknown) => problemsOf(JSON.parse(JSON.stringify(tree)), TREE_SCHEMA)

test('every tree forge draws matches the node schema: each lane state, GitHub, TeamCity, verify, gaps, clean up and Jira', () => {
  const url = 'https://github.com/o/r/pull/42'
  const signal = {
    ci: 'failed', checks: { passed: 1, total: 3 }, review: 'changes', conflicts: false, draft: false, state: 'open', additions: 3, deletions: 1, files: 2, openThreads: 1,
    reviewers: [{ login: 'sam', review: 'approved' }, { login: 'kim', review: 'changes' }, { login: 'acme/payments', review: 'pending' }],
    threads: [{ status: 'open', author: 'sam', text: 'Retry only on 503.', url: `${url}#r1`, path: 'src/retry.ts', line: 4 }, { status: 'resolved', author: 'kim', text: 'Fixed', url: `${url}#r2` }, { status: 'outdated', author: '', text: '' }],
    pictures: { sam: 'data:image/png;base64,AAAA' },
  }
  const plan = {
    ...REGISTRY.plan!,
    parent: { key: 'PROJ-1', title: '[Widget] Retire the old card readers', type: 'story' as const },
    prs: REGISTRY.plan!.prs.map(row => ({ ...row, rules: ['When a 503 comes back, it retries.'], steps: [['Given a 503', 'When it is sent', 'Then it retries']], tests: [['Refunds.Retries_on_503']] })),
    done: [{ criterion: 'Nothing reads the config', by: 'forge' as const, subTask: 'PROJ-2', source: 'Datadog', steps: ['Given the config', 'Then nothing reads it'] }, { criterion: 'The ticket holds', by: 'you' as const }],
    tasks: [{ key: 'PROJ-4', title: 'Tell the team', status: 'Resolved' }],
  }
  const trees = LANE_STATES.flatMap(state => {
    const registry = {
      ...REGISTRY, plan,
      lanes: REGISTRY.lanes.map(lane => (lane.id === 'wt-2' ? { ...lane, state, prNumber: 42, prUrl: url, rules: { done: [0], now: null } } : { ...lane, prUrl: URL41 })),
      verify: { 0: 'passed' as const }, gaps: { 0: { gap: 'The cart still reads the flag', state: 'planning' as const } }, cleanup: { 'PROJ-2': { worktrees: true }, pruned: false },
    }
    const facts = deployFact([{ env: { 'Build & Publish': { state: 'done', build: { number: '7' } }, 'Deploy to Testing': { state: 'failed' } }, kinds: { 'Deploy to Testing': 'deploy' } }])
    const jira = { 'PROJ-1': { key: 'PROJ-1', summary: '[Widget] Retire the old card readers', type: 'story', status: 'Open', category: 'todo' }, 'PROJ-3': { key: 'PROJ-3', summary: 'Remove the scope', type: 'task', status: 'Closed', category: 'done', resolution: 'cancelled' } }
    return [
      ticketTree(EMPTY, { ...VIEW, registry, facts, states: STATES } as never, 'vscode', { [url]: signal as never }),
      ticketTree(EMPTY, { ...VIEW, registry, facts, states: STATES, jira } as never, 'vscode', { [url]: signal as never }),
      ticketTree(EMPTY, { ...VIEW, registry: { ...registry, plan: { prs: [] }, lanes: [] } } as never),
    ]
  })
  const tracking = {
    site: 'https://acme.atlassian.net',
    items: {
      'PROJ-12': { key: 'PROJ-12', summary: 'Retire the card readers', type: 'story', status: 'In Progress', category: 'progress' },
      'PROJ-13': { key: 'PROJ-13', summary: 'Drop the flag', type: 'task', status: 'Done', category: 'done', parent: 'PROJ-12' },
    },
    pullRequests: { 'PROJ-13': [{ number: 41, title: 'Drop the flag', state: 'merged', url: 'https://github.com/acme/acme-api/pull/41', repository: 'acme/acme-api' }] },
  }
  trees.push(trackedTree('PROJ-12', tracking as never), trackedTree('PROJ-99', tracking as never))
  for (const tree of trees) expect([tree.key, shapeProblems(tree)]).toEqual([tree.key, []])
})

test('every scenario run drawn from its reports matches the node schema', () => {
  for (const scenario of Object.values(SCENARIOS)) expect(shapeProblems(ticketTree(fold(scenario), VIEW))).toEqual([])
})

test('a node outside the schema shows as one line naming the break, so it is never silent', () => {
  const tree = ticketTree(EMPTY, VIEW)
  const broken = { ...tree, children: [{ ...tree.children[0]!, icon: 'review' as const, title: '' }] }
  expect(schemaBreaks([tree])).toEqual([])
  expect(JSON.stringify(treeOf([broken], ui))).toContain('Forge drew a node outside schemas/tree.schema.json')
})

test('a test run that names its own results folder is still recorded, from the files it wrote in that run', async ($, on) => {
  watch(on)
  engineStart(on)
  mock.clock(on)
  const folder = '/home/me/.forge/tests/full'
  const trx = '<TestRun><Results><UnitTestResult testName="Refunds.Retries_on_503" outcome="Passed" /><UnitTestResult testName="Refunds.Gives_up" outcome="Failed" /></Results></TestRun>'
  const session = testRunSession(on, '/w/.worktrees/PROJ-1-wt-2', { [`${folder}/run.trx`]: trx, '/home/me/.forge/config/states.json': JSON.stringify(STATES) })
  on('fs.stat', (_, event) => ({ value: { kind: event.path === folder ? 'dir' : 'file', size: 1, mtimeMs: Number.MAX_SAFE_INTEGER, isLink: false } }))
  await $.session.start({ cwd: '/w/.worktrees/PROJ-1-wt-2', surface: 'desktop', isInteractive: true })
  await $.tool.call({ tool: 'Bash', command: 'dotnet test --results-directory ~/.forge/tests/full --logger trx', tool_use_id: 'toolu_10' } as never)
  expect(session.commands).toEqual(['dotnet test --results-directory ~/.forge/tests/full --logger trx'])
  expect(session.stored).toEqual([{ key: 'PROJ-1', pr: 'S2·1', results: [
    { name: 'Refunds.Retries_on_503', outcome: 'passed' }, { name: 'Refunds.Gives_up', outcome: 'failed' },
  ] }])
  expect(session.argvs.some(argv => argv[0] === 'rm')).toBe(false)
})

test("a rule is done only when its tests passed: the agent saying so is not enough, and an unrun test keeps it open", () => {
  const plan = testedPlan([['Quantity.Allows_b'], ['Quantity.Blocks_d']])
  const registry = { ...REGISTRY, plan, lanes: laneIn('building').map(lane => ({ ...lane, rules: { done: [0, 1], now: null } })) }
  const tree = ticketTree(EMPTY, { ...VIEW, registry, tests: { 'S1·1': { 'Quantity.Allows_b': { outcome: 'passed', at: 1, agent: null } } } } as never)
  const rules = tree.children[0]!.children[0]!.children.filter(child => child.key.includes(':rule:'))
  expect(rules.map(rule => rule.icon)).toEqual(['done', 'pending'])
  expect(tree.children[0]!.children[0]!.count).toBe('1 of 2 rules')
})

test("a finished or waiting rule is one line: only the rule being built or a failed one shows its Gherkin", () => {
  const base = testedPlan([['Quantity.Allows_b'], ['Quantity.Blocks_d'], ['Quantity.Logs_f']])
  const plan = { ...base, prs: base.prs.map((row, index) => (index === 0 ? { ...row, rules: ['When a, then b.', 'When c, then d.', 'When e, then f.'], steps: [['Given a', 'Then b'], ['Given c', 'Then d'], ['Given e', 'Then f']] } : row)) }
  const registry = { ...REGISTRY, plan, lanes: laneIn('building').map(lane => ({ ...lane, rules: { done: [0], now: 1 } })) }
  const tests = { 'S1·1': { 'Quantity.Allows_b': { outcome: 'passed', at: 1, agent: null } } }
  const rules = ticketTree(EMPTY, { ...VIEW, registry, tests } as never).children[0]!.children[0]!.children.filter(child => child.key.includes(':rule:'))
  expect(rules.map(rule => [rule.icon, Boolean(rule.steps?.length), rule.fold?.open ?? null])).toEqual([['done', false, false], ['progress', true, true], ['pending', false, false]])
})

test("a test named like a method reads as words; a test named in words stays as written", () => {
  expect(readableTestName('AcmeStoreCardTests.Store_KnownCountry_SendsOneCardOnFileRequest')).toBe('Store, known country, sends one card on file request')
  expect(readableTestName('Refunds.Retries_on_503')).toBe('Retries on 503')
  expect(readableTestName('the stack template passes cfn-lint')).toBe('the stack template passes cfn-lint')
})

const URL42 = 'https://github.com/o/r/pull/42'
const TOKEN_PAGE = 'https://tc.example/profile.html?item=accessTokens'
const noToken = { teamcity: { facet: null, readAt: 1, ok: false, why: 'notoken', link: TOKEN_PAGE } }

test('a token problem several merged PRs share shows once under the story, with how to fix it in full and one link', () => {
  const registry = { ...REGISTRY, lanes: REGISTRY.lanes.map((lane, index) => ({ ...lane, state: 'merged', prNumber: 41 + index, prUrl: [URL41, URL42][index] })) }
  const view = { ...VIEW, registry, facts: { [URL41]: noToken, [URL42]: noToken } } as never
  const tree = pane(EMPTY, uiTerminal, view)
  const drawn = lines(tree).join('\n')
  expect(drawn).toContain('├── \uf0f3  Claude has no TeamCity token \uf407  2')
  expect(drawn.split('Claude has no TeamCity token')).toHaveLength(2)
  expect(drawn).toContain('Name its token variable under teamcityTokens in ~/.forge/config/settings.json, and set it under env in ~/.claude/settings.json')
  expect(find(tree, node => node.type === 'Button' && node.props.label === 'Create a token')).toHaveLength(1)
  expect(schemaBreaks([ticketTree(EMPTY, view)])).toEqual([])
})

const threadsSignal = (statuses: string[]) => ({
  ci: null, review: null, reviewers: [], conflicts: false, draft: false, state: 'open', additions: 1, deletions: 1, files: 1, openThreads: statuses.filter(status => status === 'open').length,
  threads: statuses.map((status, index) => ({ status, author: 'sam', text: `Comment ${index}`, url: `${URL41}#r${index}`, path: 'src/RefundExtensions.cs', line: index + 1 })),
})
const openChange = { ...REGISTRY, lanes: REGISTRY.lanes.slice(0, 1).map(lane => ({ ...lane, state: 'approved', prUrl: URL41 })) }

test('beside an open comment, the resolved and outdated ones fold into one row that opens to every one of them', () => {
  const view = { ...VIEW, registry: openChange } as never
  const signals = { [URL41]: threadsSignal(['resolved', 'open', 'outdated']) } as never
  const folded = lines(pane(EMPTY, uiTerminal, view, { signals })).join('\n')
  expect(folded).toContain(' \uf0f3  \uf075  1')
  expect(folded).toContain(' \uf00c  \uf075  2')
  expect(folded).not.toContain('Comment 0')
  const opened = lines(pane(EMPTY, uiTerminal, view, { signals, folds: { 'S1·1:comments:closed': true } })).join('\n')
  expect(opened).toContain('Comment 0')
  expect(opened).toContain('Comment 2')
  expect(schemaBreaks([ticketTree(EMPTY, view, 'vscode', signals)])).toEqual([])
})

test('the terminal draws no zero-width break points, which it shows as text', () => {
  const signal = { ...threadsSignal([]), reviewers: [{ login: 'acme/domain-refund-payments', review: 'pending' }] }
  const drawn = lines(pane(EMPTY, uiTerminal, { ...VIEW, registry: openChange } as never, { signals: { [URL41]: signal } as never })).join('\n')
  expect(drawn).toContain('\uf007  acme/domain-refund-payments')
})

test('in the terminal a comment is its file link with a box under it: the author and severity, then the text with its code coloured and no backticks', () => {
  const signal = { ...threadsSignal(['open']), threads: [{ status: 'open', author: 'sam', text: 'Rename `Retry` before `Refund` runs.', url: `${URL41}#r1`, path: 'src/RefundExtensions.cs', line: 1, severity: 'high' }] }
  const tree = pane(EMPTY, uiTerminal, { ...VIEW, registry: openChange } as never, { signals: { [URL41]: signal } as never })
  expect(lines(tree).some(row => row.endsWith(' \uf0f3  RefundExtensions.cs:1'))).toBe(true)
  const box = find(tree, node => String(node.props.key).startsWith('comment-box:'))
  expect(box).toHaveLength(1)
  expect(box[0]!.props.borderStyle).toBe('round')
  expect(lines(box[0]).filter(row => !row.startsWith('─'))).toEqual([' S  sam \uf071', 'Rename Retry before Refund runs.'])
})

test('an open comment has Fix and Reply, Copilot gets no Reply, and the comments row turns auto-fix on', () => {
  const pressed: unknown[][] = []
  const comments = { fix: (...values: unknown[]) => pressed.push(['fix', ...values]), reply: (...values: unknown[]) => pressed.push(['reply', ...values]), autoFix: (...values: unknown[]) => pressed.push(['auto', ...values]), autoFixed: [] }
  const threads = ['sam', 'copilot-pull-request-reviewer'].map((author, index) => ({ status: 'open', author, text: 'Fix it', url: `${URL41}#r${index}` }))
  const signal = { ...threadsSignal(['open', 'open']), threads: [...threads, { status: 'resolved', author: 'kim', text: 'Done', url: `${URL41}#r9` }] }
  const tree = pane(EMPTY, uiTerminal, { ...VIEW, registry: openChange } as never, { signals: { [URL41]: signal }, comments } as never)
  const labelled = (label: string) => find(tree, node => node.type === 'Button' && node.props.label === label)
  expect([labelled('Fix').length, labelled('Reply').length, labelled('Auto-fix off').length]).toEqual([2, 1, 1])
  for (const label of ['Fix', 'Reply', 'Auto-fix off']) (labelled(label)[0]!.props.onPress as () => void)()
  expect(pressed).toEqual([['fix', URL41, `${URL41}#r0`], ['reply', `${URL41}#r0`], ['auto', URL41]])
})

test('auto-fix hands each open comment of a watched pull request to the session once', () => {
  const signals = { [URL41]: { ...threadsSignal(['open', 'open', 'resolved']), threads: [1, 2, 3].map(index => ({ status: index === 3 ? 'resolved' : 'open', author: 'sam', text: 'x', url: `${URL41}#r${index}` })) } } as never
  expect(toFix({}, signals)).toEqual([])
  expect(toFix({ [URL41]: [`${URL41}#r1`] }, signals)).toEqual([{ pullRequest: URL41, comments: [`${URL41}#r2`] }])
  expect(toFix({ [URL41]: [`${URL41}#r1`, `${URL41}#r2`] }, signals)).toEqual([])
})

test('forge_auto_fix gives this session the open comments, and refuses a pull request forge does not follow', async ($, on) => {
  watch(on)
  engineStart(on)
  const clock = mock.clock(on)
  const facet = { ...threadsSignal(['open']), threads: [{ status: 'open', author: 'sam', text: 'Retry only on 503.', url: `${URL}#r1` }] }
  store(on, [row({ ...withUrl, lanes: withUrl.lanes.map(lane => (lane.id === 'wt-1' ? { ...lane, state: 'open' } : lane)) }, { [URL]: { github: { facet, readAt: 1, ok: true, why: null } } })])
  const prompts: string[] = []
  on('prompt.submit', (_, event) => { prompts.push(event.text); return { text: event.text } })
  await $.session.start({ cwd: '/w', surface: 'terminal', isInteractive: true })
  const call = (pullRequest: string) => $.tool.call({ tool: 'mcp__forge__forge_auto_fix', pullRequest, on: true } as never) as Promise<{ isError?: boolean }>
  expect((await call('https://github.com/o/r/pull/999')).isError).toBe(true)
  await call(URL)
  await clock.advance(5000)
  await call(URL)
  await clock.advance(5000)
  expect(prompts.filter(prompt => prompt.includes(`${URL}#r1`))).toHaveLength(1)
})

test('in a narrow terminal the header drops its count so its title stays', () => {
  const view = { ...VIEW, registry: openChange } as never
  expect(lines(pane(EMPTY, { ...uiTerminal, columns: 40 }, view))[0]).toBe('\uf02e  PROJ-1 Retire the old card readers')
})

test('terminal icons replace only status words, never a title or a tracker status that reads like one', () => {
  expect(['3 of 5 rules', 'no pull request', 'outdated', 'Closed'].map(countIcons)).toEqual(['3/5', '\uf407  0', '\uf1da', 'Closed'])
  expect(['Merges after Add config is in production', 'Held: Freeze', 'running the tests'].map(noteIcons)).toEqual(['\uf252  Add config \uf135  production', '\uf256  Freeze', 'running the tests'])
  const plan = { ...REGISTRY, plan: { ...REGISTRY.plan, prs: REGISTRY.plan!.prs.map((item, index) => (index ? item : { ...item, name: 'No open comments' })) } }
  expect(lines(pane(EMPTY, uiTerminal, { ...VIEW, registry: plan } as never)).join('\n')).toContain('No open comments')
})
