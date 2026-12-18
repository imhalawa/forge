import { expect, mock, test } from 'claude-code/testing'
import { mergeTokens } from '../../src/kit/tokens'

import type { ForgeReport, LensState } from '../../types'
import { conductor, lane, laneOf, REGISTRY, SCENARIOS } from './fixtures'
import { pane } from '../../src/views/pane'
import { type Node as TreeNode, STATE_ICON, ticketTree, trackedTree } from '../../src/views/nodes'
import { RUN_STATES } from '../../src/kit'
import { apply, EMPTY } from '../../src/state/report'
import { checksOf, ciOf, openThreadsOf, parseSignal, type Signal, waitingOn } from '../../src/adapters/github/parse'
import { read, STATES } from '../fixtures/states'
import { withBreakPoints, editorCommand, splitPrefix } from '../../src/views/text'
import { type View, workItems } from '../../src/state/tree'

type Node = { type: string; props: Record<string, unknown>; children?: unknown }
const make = (type: string) => (props: Record<string, unknown>) => ({ type, props }) as never
const table = { Box: make('Box'), Text: make('Text'), Svg: make('Svg'), Link: make('Link'), Button: make('Button') } as never
const ui = { surface: 'desktop', t: table } as const
const uiTerminal = { surface: 'terminal', t: table } as const

const kids = (n: Node): unknown[] => {
  const c = n.children ?? n.props?.children
  return (Array.isArray(c) ? c : [c]).flat(Infinity as 1)
}
const isNode = (v: unknown): v is Node => typeof v === 'object' && v !== null && 'type' in v

const inline = (k: unknown): string => {
  if (typeof k === 'string' || typeof k === 'number') return String(k)
  if (isNode(k) && k.type === 'Link') return kids(k).map(inline).join('') || String(k.props.label ?? k.props.href)
  if (isNode(k) && k.type === 'Text') return kids(k).map(inline).join('')
  return ''
}

const lines = (v: unknown): string[] => {
  if (typeof v === 'string' || typeof v === 'number') return [String(v)]
  if (!isNode(v)) return []
  if (v.type === 'Svg') return []
  if (v.type === 'Button' && /^(link|ref):/u.test(String(v.props.key))) return [String(v.props.label)]
  if (v.type === 'Button' && kids(v).some(k => isNode(k) && k.props.underline)) return []
  if (v.type === 'Text') return [kids(v).map(inline).join('').split('\n')[0]!]
  const inner = kids(v).map(lines)
  if (v.props?.flexDirection === 'row') {
    const flush = v.props.columnGap === 0 || String(v.props.key).startsWith('lead:')
    const one = flush ? inner.map(l => l.join(' ')).join('') : inner.flat().filter(Boolean).join(' ')
    return one ? [one] : []
  }
  return inner.flat()
}
const text = (v: unknown) => lines(v).join(' ')
const find = (v: unknown, ok: (n: Node) => boolean): Node[] =>
  isNode(v) ? [...(ok(v) ? [v] : []), ...kids(v).flatMap(k => find(k, ok))] : []
const rows = (v: unknown) =>
  find(v, n => String(n.props.key ?? '').startsWith('row:')).map(n => lines(n)[0])

const fold = (reports: ForgeReport[]): LensState => reports.reduce(apply, EMPTY)
const needing = (r: ForgeReport, ask: string): ForgeReport => ({ ...r, needsYou: true, ask })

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
  expect(lines(pane(fold(SCENARIOS[9]), uiTerminal))[3]?.startsWith('▶ wt-1 · S1·1')).toBe(true))

test('pane head: ticket, then the count', () => {
  const l = lines(pane(fold(SCENARIOS[9]), ui))
  expect(l[0]).toBe('PROJ-123 Refund metric')
  expect(l[1]).toBe('0 of 4 merged, 1 needs you')
})

test('pane Now box lists every call, outlined in the accent', () => {
  const tree = pane(fold([...SCENARIOS[5], needing(lane('wt-1', 'review', 'review'), 'Review wt-1')]), ui)
  const [now] = find(tree, n => n.props.key === 'now')
  expect(now?.props.borderColor).toBe('suggestion')
  expect(now?.props.paddingY).toBe(0)
  expect(lines(now)).toEqual(['Narrow criterion 2?', 'Review wt-1'])
})

test('only a lane needing you is outlined, with paddingY 0', () => {
  const outlined = find(pane(fold(SCENARIOS[9]), ui), n => n.props.borderStyle !== undefined)
  expect(outlined.map(n => String(n.props.key))).toEqual(['now', 'row:wt-1 · S1·1'])
  for (const n of outlined) {
    expect(n.props.borderColor).toBe('suggestion')
    expect(n.props.paddingY).toBe(0)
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
  expect(find(tree, n => String(n.props.key ?? '').startsWith('call:')).map(n => n.props.key))
    .toEqual(['call:wt-2 · S1·2', 'call:wt-1 · S1·1'])
})

test('planning leaves out the merged count', () => {
  expect(lines(pane(fold(SCENARIOS[1]), ui))[1]).toBe('1 needs you')
  const quiet = lines(pane(fold(SCENARIOS[1].slice(0, 4)), ui))
  expect(quiet.some(l => l.includes('merged'))).toBe(false)
  expect(quiet).not.toContain('')
})

test('every scenario draws on both tables', () => {
  for (const reports of Object.values(SCENARIOS)) {
    for (const u of [ui, uiTerminal]) {
      expect(() => pane(fold(reports), u)).not.toThrow()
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
type On = Parameters<Extract<Parameters<typeof test>[1], (...a: never[]) => unknown>>[1]
const watch = (on: On): Seen => {
  const seen: Seen = { status: [], toasts: [], sounds: [], opened: [] }
  on('ui.status', (_, e) => { seen.status.push(e.text); return { value: undefined } })
  on('ui.toast', (_, e) => { seen.toasts.push(e.text); return { value: undefined } })
  on('audio.play', (_, e) => { seen.sounds.push(e.clip); return { value: undefined } })
  on('ui.open', (_, e) => { seen.opened.push(e.id); return { value: { isPlaced: true } } })
  return seen
}
const report = ($: { tool: { call: (e: never) => Promise<unknown> } }, r: ForgeReport) =>
  $.tool.call({ tool: TOOL, ...r } as never)

test('the pane opens on the first report only', async ($, on) => {
  const seen = watch(on)
  for (const r of SCENARIOS[4]) await report($, r)
  expect(seen.opened).toEqual(['forge'])
})

test('the session reaches the pane through forge_report', async ($, on) => {
  watch(on)
  await report($, conductor('started', 'x'))
  await report($, lane('wt-1', 'progress', 'building', { session: 'sess-7f2' }))
  const p = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(lines(await p.drawn())).toContain('base main, session sess-7f2')
  await p.unmount()
})

const engineStart = (on: On) => {
  const registered: { tools: unknown[]; commands: unknown[] } = { tools: [], commands: [] }
  on('tool.register', (_, e) => { registered.tools.push(e); return { value: { tool: TOOL } } })
  on('command.register', (_, e) => { registered.commands.push(e); return { value: { command: e.name } } })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  return registered
}

test('forge_report is in the prompt\'s tool list, and /forge-pane is registered', async ($, on) => {
  watch(on)
  const registered = engineStart(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect(registered.tools).toEqual([expect.objectContaining({ name: 'forge_report', isDeferred: false }), expect.objectContaining({ name: 'forge_track', isDeferred: false })])
  expect(registered.commands).toEqual([expect.objectContaining({ name: 'forge-pane' })])
})

test('/forge-pane opens the pane', async ($, on) => {
  const seen = watch(on)
  engineStart(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const { text: out } = await $.command.run({ command: 'forge-pane' } as never) as { text?: string }
  expect(seen.opened).toEqual(['forge'])
  expect(out).toBe('Forge pane opened.')
})

test('typing /forge opens the pane; other prompts and /forge-pane typed as a prompt do not', async ($, on) => {
  const seen = watch(on)
  engineStart(on)
  ;(on as (event: string, hook: (...a: any[]) => unknown) => void)('prompt.submit', (_$: unknown, e: { text: string }) => ({ text: e.text }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.submit({ text: 'hello' } as never)
  await $.prompt.submit({ text: '/forge-pane' } as never)
  expect(seen.opened).toEqual([])
  await $.prompt.submit({ text: '/forge PROJ-1' } as never)
  expect(seen.opened).toEqual(['forge'])
})

test('a key named in a prompt asks the model to confirm it, and opens nothing until forge_track confirms it', async ($, on) => {
  const seen = watch(on)
  engineStart(on)
  const notes: (readonly string[] | undefined)[] = []
  ;(on as (event: string, hook: (...a: any[]) => unknown) => void)('prompt.submit', (_$: unknown, e: { text: string; context?: readonly string[] }) => { notes.push(e.context); return { text: e.text } })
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
  ;(on as (event: string, hook: (...a: any[]) => unknown) => void)('prompt.submit', (_$: unknown, e: { text: string }) => ({ text: e.text }))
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
  const p = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(lines(await p.drawn())).not.toContain('PROJ-123-refund-metric')
  await p.unmount()
})

const VIEW: View = { key: 'PROJ-1', registry: REGISTRY, remote: 'git@github.com:o/r.git' }
const withLane = (id: string, state: string, extra: Record<string, unknown> = {}): View =>
  ({ ...VIEW, registry: { ...REGISTRY, lanes: REGISTRY.lanes.map(l => (l.id === id ? { ...l, state, ...extra } : l)) } })
const links = (v: unknown) => find(v, n => n.type === 'Link').map(n => n.props.href)

test('the tracker shows each work item with its PRs directly under it, all hanging off a base line under the story', () =>
  expect(lines(pane(EMPTY, uiTerminal, VIEW)).map(line => (line.startsWith('┬─') ? '┬─' : line))).toEqual([
    '▮ PROJ-1 Retire the old card readers 0 of 2 work items done',
    '┬─',
    '├─[◐] PROJ-2 Remove config 1 of 2 merged',
    '│ ├─[●] #41 Remove the config',
    '│ └─[○] Remove the config docs',
    '└─[◐] PROJ-3 Remove scope',
    '  └─[◐] Wt 2',
  ]))

const URL41 = 'https://github.com/o/r/pull/41'
const deployFact = (tracks: unknown[], over: Record<string, unknown> = {}) => ({ [URL41]: { teamcity: { facet: { tracks }, readAt: 1, ok: true, why: null, ...over } } })
const merged41 = { ...REGISTRY, lanes: REGISTRY.lanes.map(l => (l.id === 'wt-1' ? { ...l, prUrl: URL41 } : l)) }

test('a merged PR lists each environment straight under it, with its state, and no Deploy row', () => {
  const facts = deployFact([{ env: { testing: { state: 'done', build: { number: '7', url: 'https://tc/7' } }, acceptance: { state: 'running' }, production: { state: 'pending' } } }])
  const l = lines(pane(EMPTY, uiTerminal, { ...VIEW, registry: merged41, facts } as never)).join('\n')
  expect(l).toContain('│ ├─[●] #41 Remove the config\n│ │ ├─[✓] #7 Test passed\n│ │ ├─[◐] Acceptance running\n│ │ └─[○] Production not started')
})

test('a merged PR whose rows are all done folds, and the build number of an environment links to its build', () => {
  const facts = deployFact([{ env: { testing: { state: 'done', build: { number: '7', url: 'https://tc/7' } } } }])
  expect(lines(pane(EMPTY, uiTerminal, { ...VIEW, registry: merged41, facts } as never)).join('\n')).not.toContain('Deploy')
  const prOpen = { folds: { 'S1·1': true } } as never
  const desktop = pane(EMPTY, ui, { ...VIEW, registry: merged41, facts } as never, prOpen)
  expect(find(desktop, n => n.type === 'Link' && n.props.href === 'https://tc/7').map(n => inline(n))).toEqual(['#7'])
  const terminal = pane(EMPTY, uiTerminal, { ...VIEW, registry: merged41, facts } as never, prOpen)
  expect(find(terminal, n => n.type === 'Button' && String(n.props.key).includes(':stage:')).map(n => n.props.label)).toEqual(['#7'])
})

test('a PR that is not merged has no deploy line, even if a fact exists', () => {
  const registry = { ...merged41, lanes: merged41.lanes.map(l => (l.id === 'wt-1' ? { ...l, state: 'passed' } : l)) }
  const facts = deployFact([{ env: { testing: { state: 'done' } } }])
  expect(lines(pane(EMPTY, uiTerminal, { ...VIEW, registry, facts } as never)).join('\n')).not.toContain('Test')
})

test('a deploy nobody started, and a pipeline that could not be read, are said under the PR', () => {
  const waiting = deployFact([{ env: { testing: { state: 'waiting' }, production: { state: 'pending' } } }])
  expect(lines(pane(EMPTY, uiTerminal, { ...VIEW, registry: merged41, facts: waiting } as never)).join('\n')).toContain('│ │ ├─[!] Test waiting for you\n│ │ ├─[○] Production not started')
  expect(lines(pane(EMPTY, uiTerminal, { ...VIEW, registry: merged41, facts: waiting } as never)).join('\n')).toContain('No deploy has started in Test: start it in TeamCity')
  const unmapped = { [URL41]: { teamcity: { facet: null, readAt: 1, ok: false, why: 'unmapped' } } }
  expect(lines(pane(EMPTY, uiTerminal, { ...VIEW, registry: merged41, facts: unmapped } as never)).join('\n')).toContain('No pipeline is mapped for this repo')
})

test('a missing or refused TeamCity token says so, with a link to create one', () => {
  const link = 'https://tc.example/profile.html?item=accessTokens'
  const facts = { [URL41]: { teamcity: { facet: null, readAt: 1, ok: false, why: 'notoken', link } } }
  const desktop = pane(EMPTY, ui, { ...VIEW, registry: merged41, facts } as never)
  expect(find(desktop, n => n.type === 'Link' && n.props.href === link).map(n => inline(n))).toEqual(['Create a token'])
  const terminal = pane(EMPTY, uiTerminal, { ...VIEW, registry: merged41, facts } as never)
  expect(find(terminal, n => n.type === 'Button' && String(n.props.key).startsWith('link:token:')).map(n => n.props.label)).toEqual(['Create a token'])
  expect(lines(terminal).join('\n')).toContain('Claude has no TeamCity token')
})

test("the environments under a PR are the ones the pipeline has, not a fixed list", () => {
  const facts = deployFact([{ env: { staging: { state: 'done' }, production: { state: 'pending' } } }])
  const l = lines(pane(EMPTY, uiTerminal, { ...VIEW, registry: merged41, facts } as never)).join('\n')
  expect(l).toContain('[✓] Staging passed')
  expect(l).toContain('[○] Production')
  expect(l).not.toContain('Acceptance')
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
  const l = lines(pane(EMPTY, uiTerminal, { ...VIEW, registry }))
  expect(l).toContain('│ └─[○] Remove the config docs')
  expect(l).toContain('│   └─[!] Acceptance criteria 1 of 2 met')
  expect(l).toContain('│     ├─[✓] No service calls the scope')
  expect(l).toContain('│     │   Forge checks it in Datadog')
  expect(l).toContain('│     └─[!] The settings page still loads')
  expect(l.join('\n')).not.toContain('Verify')
})

test('a PR without a name reads its branch in words', () =>
  expect(lines(pane(EMPTY, uiTerminal, VIEW))).toContain('  └─[◐] Wt 2'))

test('in the terminal a change waiting on your review is one ‹› button right before the sub-task name, not a row', () => {
  const tree = pane(EMPTY, uiTerminal, withLane('wt-2', 'review', { worktree: '/r/.worktrees/PROJ-1-wt-2' }))
  expect(lines(tree).join('\n')).not.toContain('Review and stage')
  const review = find(tree, n => n.type === 'Button' && n.props.label === 'Review and stage the change')
  expect(review).toHaveLength(1)
  expect(find(review[0]!, n => n.type === 'Text' && n.props.underline === true && kids(n)[0] === '‹›')).toHaveLength(1)
})

test('in the terminal a PR in work opens in the editor from one ‹› button before its name, with no label at the right', () => {
  const opened: string[][] = []
  const tree = pane(EMPTY, uiTerminal, withLane('wt-2', 'building', { worktree: '/r/.worktrees/PROJ-1-wt-2' }), { open: c => { opened.push(c) } })
  expect(lines(tree).join('\n')).not.toContain('Open in the editor')
  const opener = find(tree, n => n.type === 'Button' && n.props.label === 'Open in the editor')
  expect(opener).toHaveLength(1)
  expect(find(opener[0]!, n => n.type === 'Text' && kids(n)[0] === '‹›')).toHaveLength(1)
  ;(opener[0]!.props.onPress as () => void)()
  expect(opened).toEqual([['open', '-a', 'Visual Studio Code', '/r/.worktrees/PROJ-1-wt-2']])
})

test('on the desktop a change waiting on your review is one eye button before the sub-task, not a row', () => {
  const opened: string[][] = []
  const tree = pane(EMPTY, ui, withLane('wt-2', 'review', { worktree: '/r/.worktrees/PROJ-1-wt-2' }), { open: c => { opened.push(c) } })
  expect(lines(tree).join('\n')).not.toContain('Review and stage')
  const eye = find(tree, n => n.type === 'Button' && n.props.key === 'open:PROJ-3')
  expect(eye).toHaveLength(1)
  ;(eye[0]!.props.onPress as () => void)()
  expect(opened).toEqual([['open', '-a', 'Visual Studio Code', '/r/.worktrees/PROJ-1-wt-2']])
})

test('the ticket, the sub-tasks and the PR numbers are links', () =>
  expect(links(pane(EMPTY, ui, VIEW))).toEqual([
    'https://example.atlassian.net/browse/PROJ-1',
    'https://example.atlassian.net/browse/PROJ-2',
    'https://github.com/o/r/pull/41',
    'https://example.atlassian.net/browse/PROJ-3',
  ]))

test('nothing but the tree: no call box, no branches, no codes', () => {
  const l = lines(pane(fold(SCENARIOS[9]), uiTerminal, VIEW)).join('\n')
  for (const hidden of ['Your call', 'S1·1', 'S2·1', 'PROJ-1-wt-1', 'session', 'base main']) expect(l).not.toContain(hidden)
})

test('a waiting PR is dim, a dropped one is gone', () => {
  const registry = { ...REGISTRY, lanes: [...REGISTRY.lanes, laneOf('wt-3', 'S1·2', 'PROJ-2', 'pending', { dependsOn: ['wt-2'] })] }
  const tree = pane(EMPTY, uiTerminal, { ...VIEW, registry })
  expect(lines(tree)).toContain('│ └─[↳] Remove the config docs')
  expect(lines(pane(EMPTY, uiTerminal, withLane('wt-2', 'dropped')))).not.toContain('  └─[◐] Wt 2')
})

test('there are no Build, Ship or Verify stages above the PRs', () => {
  const l = lines(pane(EMPTY, uiTerminal, VIEW)).join('\n')
  expect(l).not.toContain('Build')
  expect(l).not.toContain('Ship')
})

test('a PR lists its children in order: rules, checks, approvals, comments, then its criteria', () => {
  const url = 'https://github.com/o/r/pull/41'
  const registry = {
    ...REGISTRY,
    plan: { ...REGISTRY.plan!, prs: REGISTRY.plan!.prs.slice(0, 1).map(row => ({ ...row, rules: ['Config is gone'] })), done: [{ criterion: 'Nothing reads it', by: 'forge', subTask: 'PROJ-2' }] },
    lanes: REGISTRY.lanes.slice(0, 1).map(l => ({ ...l, state: 'building', prUrl: url })),
  } as never
  const signals = { [url]: { ci: 'running', checks: { passed: 3, total: 5 }, review: null, reviewers: [{ login: 'sam', review: 'approved' }, { login: 'kim', review: 'pending' }], conflicts: false, draft: false, state: 'open', additions: 1, deletions: 1, files: 1, openThreads: 2 } }
  const titles = lines(pane(EMPTY, uiTerminal, { ...VIEW, registry }, { signals: signals as never })).map(row => row.replace(/^[│├└─\s]*(\[.\] )?/u, ''))
  const order = ['Config is gone', 'Checks 3 of 5 passed', 'Approvals 1 of 2 approved', '2 open comments', 'Nothing reads it']
  const positions = order.map(title => titles.findIndex(row => row.startsWith(title)))
  expect(positions.every(position => position >= 0)).toBe(true)
  expect([...positions].sort((a, b) => a - b)).toEqual(positions)
})

test('a ticket with no sub-tasks is its own work item: its stages sit directly under it', () => {
  const plan = { ...REGISTRY.plan!, prs: REGISTRY.plan!.prs.map(r => ({ ...r, subTask: 'PROJ-1' })) }
  const l = lines(pane(EMPTY, uiTerminal, { ...VIEW, registry: { ...REGISTRY, plan } })).join('\n')
  expect(l).toContain('├─[●] #41 Remove the config')
  expect(l).not.toContain('work items done')
  expect(l.split('PROJ-1')).toHaveLength(2)
})

test('a PR row carries on-my-watch signals: whose move, checks, reviewers, size', () => {
  const url = 'https://github.com/o/r/pull/41'
  const registry = { ...REGISTRY, lanes: REGISTRY.lanes.map(l => (l.id === 'wt-1' ? { ...l, state: 'passed', prUrl: url } : l)) }
  const signals = { [url]: { ci: 'passed', review: 'approved', reviewers: [{ login: 'sam', review: 'approved' }], conflicts: false, draft: false, state: 'open', additions: 90, deletions: 109, files: 17 } as const }
  const l = lines(pane(EMPTY, uiTerminal, { ...VIEW, registry }, { signals: signals as never }))
  expect(l.join('\n')).toContain('Ready to merge 17 files +90 −109')
  expect(l.join('\n')).toContain('├─[✓] Checks')
  expect(l.join('\n')).toContain('└─[✓] Approvals 1 of 1 approved')
})

test('waiting on: conflicts first, then changes, then ready, then who is asked', () => {
  const base: Signal = { ci: 'passed', review: null, reviewers: [], conflicts: false, draft: false, state: 'open', additions: 0, deletions: 0, files: 0 }
  expect(waitingOn({ ...base, conflicts: true, review: 'approved' })).toEqual(['Conflicts', 'failed'])
  expect(waitingOn({ ...base, review: 'approved' })).toEqual(['Ready to merge', 'done'])
  expect(waitingOn({ ...base, reviewers: [{ login: 'payments-team', review: 'pending' }] })).toEqual(['Waiting on payments-team', 'muted'])
  expect(waitingOn({ ...base, ci: 'failed', review: 'approved' })).toEqual(['Checks failing', 'failed'])
})

test('gh output reads into a signal', () => {
  const s = parseSignal(JSON.stringify({
    reviewDecision: 'APPROVED', latestReviews: [{ author: { login: 'sam' }, state: 'APPROVED' }],
    reviewRequests: [{ slug: 'payments-team' }], statusCheckRollup: [{ status: 'COMPLETED', conclusion: 'SUCCESS' }],
    mergeable: 'MERGEABLE', isDraft: false, closed: false, additions: 3, deletions: 1, changedFiles: 2,
  }), read)
  expect(s).toMatchObject({ ci: 'passed', review: 'approved', state: 'open', files: 2 })
  expect(s?.reviewers).toEqual([{ login: 'sam', review: 'approved' }, { login: 'payments-team', review: 'pending' }])
  const check = (raw: unknown) => read('github', 'check', raw)
  expect(ciOf([{ status: 'IN_PROGRESS' }], check)).toBe('running')
  expect(ciOf([{ status: 'COMPLETED', conclusion: 'FAILURE' }], check)).toBe('failed')
})

test('a vendor value with no meaning in states.json is named on the PR row, not guessed', () => {
  const s = parseSignal(JSON.stringify({ statusCheckRollup: [{ conclusion: 'BRAND_NEW' }], closed: false }), read)
  expect(s).toMatchObject({ ci: 'unmapped', unmapped: ['BRAND_NEW'] })
  expect(waitingOn(s!)).toEqual(['No meaning for BRAND_NEW in states.json', 'you'])
})

test('the editor opens the whole worktree as a project, never one file', () => {
  expect(editorCommand('/w/x')).toEqual(['open', '-a', 'Visual Studio Code', '/w/x'])
  expect(editorCommand('/w/x', 'cursor')).toEqual(['open', '-a', 'Cursor', '/w/x'])
  expect(editorCommand('/w/x', 'idea')).toEqual(['open', '-a', 'IntelliJ IDEA', '/w/x'])
  expect(editorCommand('/w/x', 'code -n {path}')).toEqual(['code', '-n', '/w/x'])
  expect(editorCommand('/w/x', 'none')).toBeNull()
})

test('the tracker draws on both tables', () => {
  for (const u of [ui, uiTerminal]) expect(() => pane(EMPTY, u, withLane('wt-2', 'stopped'))).not.toThrow()
})

const COMMON = '/repo/.git'
const serve = (on: On, files: Record<string, { mtimeMs: number; text: string }>, branch = 'main') => {
  on('process.run', (_, e) => {
    const args = e.argv.join(' ')
    const stdout = args.includes('git-common-dir') ? `${COMMON}\n` : args.includes('show-current') ? `${branch}\n` : ''
    return { value: { exitCode: 0, stdout, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  on('session.repo', () => ({ value: { root: '/repo', remote: 'git@github.com:o/r.git', internal: false, name: 'o/r', id: 'o/r' } }))
  on('fs.list', () => ({ value: Object.keys(files).map(name => ({ name, kind: 'file', size: 1, mtimeMs: 1, isLink: false })) }))
  on('fs.stat', (_, e) => ({ value: { kind: 'file', size: 1, mtimeMs: files[e.path.split('/').at(-1)!]!.mtimeMs, isLink: false } }))
  on('fs.read', (_, e) => ({ value: files[e.path.split('/').at(-1)!]!.text }))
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
  registry.lanes = registry.lanes.map(l => ({ ...l, repo: '/w/shared/aws', prUrl: `https://github.com/c/aws/pull/${l.prNumber ?? 0}` }))
  const files = { 'PROJ-1.json': { mtimeMs: 1, text: JSON.stringify(registry) } }
  const listed: string[] = []
  on('fs.list', (_, e) => { listed.push(e.path); return { value: Object.keys(files).map(name => ({ name, kind: 'file', size: 1, mtimeMs: 1, isLink: false })) } })
  on('fs.stat', () => ({ value: { kind: 'file', size: 1, mtimeMs: 1, isLink: false } }))
  on('fs.read', () => ({ value: files['PROJ-1.json'].text }))
  await $.session.start({ cwd: '/w', surface: 'desktop', isInteractive: true })
  expect(listed).toEqual(['/home/me/.forge', '/home/me/.claude/forge'])
  expect(seen.opened).toEqual([])
  const p = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(lines(await p.drawn()).join('\n')).toContain('Review and stage the change')
  await p.unmount()
})

test('a PR reaching review sends one notification in plain words, and no toast', async ($, on) => {
  const seen = watch(on)
  const notified: string[] = []
  on('ui.notify', (_, e) => { notified.push(e.text); return { value: { isSent: true, channel: 'terminal_bell' } } })
  engineStart(on)
  const clock = mock.clock(on)
  const files = { 'PROJ-1.json': { mtimeMs: 1, text: json(VIEW) } }
  serve(on, files)
  await $.session.start({ cwd: '/repo', surface: 'desktop', isInteractive: true })
  files['PROJ-1.json'] = { mtimeMs: 2, text: json(withLane('wt-2', 'review')) }
  await clock.advance(5000)
  expect(notified).toEqual(['Wt 2 is ready for your review.'])
  await clock.advance(5000)
  expect(notified).toHaveLength(1)
  expect(seen.toasts).toEqual([])
  const p = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(lines(await p.drawn()).join('\n')).toContain('Review and stage the change')
  await p.unmount()
})

test('a building change lists its rules under its own row, one level in, ticked off as it goes', () => {
  const plan = { ...REGISTRY.plan!, prs: REGISTRY.plan!.prs.map((r, i) => (i === 0 ? { ...r, name: 'quantity rule', rules: ['When a, then b.', 'When c, then d.', 'When e, then f.'] } : r)) }
  const lanes = REGISTRY.lanes.map((l, i) => (i === 0 ? { ...l, state: 'building', rules: { done: [0], now: 1 } } : l))
  const l = lines(pane(EMPTY, uiTerminal, { ...VIEW, registry: { ...REGISTRY, plan, lanes } }))
  const at = l.findIndex(x => x.includes('quantity rule 1 of 3 rules'))
  expect(at).toBeGreaterThan(0)
  const indent = (x: string) => x.search(/─\[/)
  const rules = l.slice(at + 1, at + 4)
  expect(rules.map(x => x.slice(indent(x)))).toEqual(['─[✓] When a, then b.', '─[◐] When c, then d.', '─[○] When e, then f.'])
  expect(rules.every(x => indent(x) > indent(l[at]!))).toBe(true)
})

const testedPlan = (tests: string[][]) => ({ ...REGISTRY.plan!, prs: REGISTRY.plan!.prs.map((r, i) =>
  (i === 0 ? { ...r, name: 'quantity rule', rules: ['When a, then b.', 'When c, then d.'], tests } : r)) })
const laneIn = (state: string) => REGISTRY.lanes.map((l, i) => (i === 0 ? { ...l, state, rules: { done: [0, 1], now: null } } : l))

test("a rule's tests sit folded under it with their last outcome, and a failing test fails the rule and opens it", () => {
  const plan = testedPlan([['Quantity.Allows_b'], ['Quantity.Blocks_d', 'Quantity.Logs_d']])
  const tests = { 'S1·1': { 'Shop.Quantity.Allows_b': { outcome: 'passed', at: 1, agent: null }, 'Shop.Quantity.Blocks_d': { outcome: 'failed', at: 1, agent: 'agent-7' } } }
  const view = { ...VIEW, registry: { ...REGISTRY, plan, lanes: laneIn('building') }, tests }
  const l = lines(pane(EMPTY, uiTerminal, view)).join('\n')
  expect(l).toContain('quantity rule 1 of 2 rules')
  expect(l).toContain('[✓] When a, then b.')
  expect(l).not.toContain('Quantity.Allows_b')
  expect(l).toContain('[✗] When c, then d.')
  expect(l).toContain('[✗] Quantity.Blocks_d')
  expect(l).toContain('[○] Quantity.Logs_d')
  expect(l).toContain('Not run yet')
})

test('a failing test shows its rule even once the change has left building; passing ones do not', () => {
  const plan = testedPlan([['Quantity.Allows_b'], ['Quantity.Blocks_d']])
  const failing = { 'S1·1': { 'Quantity.Blocks_d': { outcome: 'failed', at: 1, agent: null } } }
  const passing = { 'S1·1': { 'Quantity.Blocks_d': { outcome: 'passed', at: 1, agent: null } } }
  const drawn = (tests: unknown) => lines(pane(EMPTY, uiTerminal, { ...VIEW, registry: { ...REGISTRY, plan, lanes: laneIn('open') }, tests } as never)).join('\n')
  expect(drawn(failing)).toContain('[✗] When c, then d.')
  expect(drawn(passing)).not.toContain('When c, then d.')
})

test('a building rule shows its Gherkin scenario under its title', () => {
  const steps = [['Given a basket', 'When b happens', 'And c happens', 'Then d holds']]
  const plan = { ...REGISTRY.plan!, prs: REGISTRY.plan!.prs.map((r, i) => (i === 0 ? { ...r, name: 'quantity rule', rules: ['When a, then b.'], steps } : r)) }
  const lanes = REGISTRY.lanes.map((l, i) => (i === 0 ? { ...l, state: 'building', rules: { done: [], now: 0 } } : l))
  const l = lines(pane(EMPTY, uiTerminal, { ...VIEW, registry: { ...REGISTRY, plan, lanes } })).join('\n')
  const at = ['When a, then b.', 'Given a basket', 'When b happens', 'And c happens', 'Then d holds'].map(text => l.indexOf(text))
  expect(at.every(index => index >= 0)).toBe(true)
  expect([...at].sort((first, second) => first - second)).toEqual(at)
})

test('no change building, no rules listed', () =>
  expect(lines(pane(EMPTY, uiTerminal, VIEW)).some(x => x.includes(' rules'))).toBe(false))

test('a sub-task with no pull request shows, and holds Implement open and Verify back until it is done', () => {
  const plan = { ...REGISTRY.plan!, prs: REGISTRY.plan!.prs.slice(0, 1), tasks: [{ key: 'PROJ-9', title: 'Archive the pipeline', status: 'open' }] }
  const registry = { ...REGISTRY, plan, lanes: REGISTRY.lanes.slice(0, 1), deploy: { [REGISTRY.plan!.prs[0]!.subTask]: { testing: 'done', acceptance: 'done', production: 'done' } } } as never
  const l = lines(pane(EMPTY, uiTerminal, { ...VIEW, registry })).join('\n')
  expect(l).toContain('PROJ-9 Archive the pipeline')
  expect(l).toContain('no pull request')
  expect(l).not.toContain('Verify 0 of')
  const doneReg = { ...(registry as object), plan: { ...plan, tasks: [{ key: 'PROJ-9', title: 'Archive the pipeline', status: 'Done' }] } } as never
  expect(lines(pane(EMPTY, uiTerminal, { ...VIEW, registry: doneReg, states: STATES })).join('\n')).toContain('No done criteria yet')
})

test('a held pull request waits and says why, not amber', () => {
  const plan = { ...REGISTRY.plan!, prs: REGISTRY.plan!.prs.map((r, i) => (i === 1 ? { ...r, hold: 'Wait for the platform team' } : r)) }
  const l = lines(pane(EMPTY, uiTerminal, { ...VIEW, registry: { ...REGISTRY, plan } })).join('\n')
  expect(l).toContain('Held: Wait for the platform team')
})

test('the root row carries a refresh control when the pane can refresh', () => {
  let pressed = 0
  const tree = pane(EMPTY, ui, VIEW, { refresh: () => { pressed += 1 } })
  const found = JSON.stringify(tree).includes('Refresh')
  expect(found).toBe(true)
  expect(pressed).toBe(0)
})

test('an old call card stops asking once the registry moves past it', () => {
  const asked = apply({ ...EMPTY, ticket: 'PROJ-1' }, { ticket: 'PROJ-1', lane: 'wt-1 · S1·1', kind: 'finding', state: 'stopped', needsYou: true, title: 'Conflicts', line: 'x' })
  const node = workItems(VIEW, asked).flatMap(sub => sub.prs).find(n => n.pr === 'S1·1')!
  expect(node.state).toBe('merged')
  expect(node.needsYou).toBe(false)
})

test('a done criterion with Gherkin steps shows Given, When, And, Then under its title, each keyword bold', () => {
  const steps = ['given every settlement since 16 Oct', 'When both legs are read from payments.payment', 'and the legacy view is the reference', 'Then each leg carries the invoice ID']
  const plan = { ...REGISTRY.plan!, done: [{ criterion: 'Both legs carry the invoice ID', by: 'forge', source: 'BigQuery', steps, subTask: 'PROJ-2' }] } as never
  const l = lines(pane(EMPTY, uiTerminal, { ...VIEW, registry: { ...REGISTRY, plan } }, { folds: { 'PROJ-2:verify': true } } as never)).join('\n')
  const at = ['Given every', 'When both', 'And the legacy', 'Then each'].map(s => l.indexOf(s))
  expect(at.every(i => i >= 0)).toBe(true)
  expect([...at].sort((a, b) => a - b)).toEqual(at)
  expect(l).toContain('Forge checks it in BigQuery')
  const tree = pane(EMPTY, uiTerminal, { ...VIEW, registry: { ...REGISTRY, plan } }, { folds: { 'PROJ-2:verify': true } } as never)
  expect(find(tree, n => n.type === 'Text' && n.props.weight === 'bold').map(n => kids(n)[0])).toEqual(['Given', 'When', 'And', 'Then'])
})

test('a criterion written as by "user" is the person\'s, like "you"', () => {
  const plan = { ...REGISTRY.plan!, done: [{ criterion: 'The stacks are empty', by: 'user', source: 'AWS', how: 'look', subTask: 'PROJ-2' }] } as never
  const l = lines(pane(EMPTY, uiTerminal, { ...VIEW, registry: { ...REGISTRY, plan } })).join('\n')
  expect(l).toContain('The stacks are empty')
  expect(l).not.toContain('Forge checks it in AWS')
})

test('nothing sits in a column at the right: every label is inline or under the title', () => {
  const plan = { ...REGISTRY.plan!, tasks: [{ key: 'PROJ-9', title: '[infra] Archive the pipeline', status: 'open' }] }
  const tree = pane(EMPTY, ui, { ...VIEW, registry: { ...REGISTRY, plan } })
  expect(JSON.stringify(tree)).not.toContain('"key":"right:')
  const l = lines(pane(EMPTY, uiTerminal, { ...VIEW, registry: { ...REGISTRY, plan } })).join('\n')
  expect(l).toContain('PROJ-9 Archive the pipeline no pull request')
  expect(l).toContain('infra')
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
  expect(closed).not.toContain('│ ├─[◐] Build · 1 of 2 merged')
  expect(lines(pane(EMPTY, uiTerminal, VIEW)).join('\n')).toContain('│ ├─[●] #41 Remove the config')
})

test('a step with a failure inside opens', () => {
  const plan = { ...REGISTRY.plan!, done: [{ criterion: 'The stacks are empty', by: 'forge', source: 'AWS', how: 'look', subTask: 'PROJ-2' }] } as never
  const registry = { ...REGISTRY, plan, verify: { 0: 'failed' } } as never
  expect(lines(pane(EMPTY, uiTerminal, { ...VIEW, registry })).join('\n')).toContain('└─[✗] The stacks are empty')
})

test('a merged pull request shows no checks, reviewers or size', () => {
  const url = 'https://github.com/o/r/pull/41'
  const registry = { ...REGISTRY, lanes: REGISTRY.lanes.map(l => (l.id === 'wt-1' ? { ...l, prUrl: url } : l)) }
  const signals = { [url]: { ci: 'passed', review: 'approved', reviewers: [], conflicts: false, draft: false, state: 'merged', additions: 1, deletions: 2, files: 3 } }
  expect(lines(pane(EMPTY, uiTerminal, { ...VIEW, registry }, { signals: signals as never })).join('\n')).not.toContain('3 files')
})

test('on the terminal a ticket key is a button that opens its URL, and no Link draws the URL after it', () => {
  const opened: string[][] = []
  const tree = pane(EMPTY, uiTerminal, VIEW, { open: c => { opened.push(c) } })
  expect(links(tree)).toEqual([])
  const key = find(tree, n => n.type === 'Button' && n.props.key === 'ref:row:PROJ-1')
  expect(key).toHaveLength(1)
  ;(key[0]!.props.onPress as () => void)()
  expect(opened).toEqual([['open', 'https://example.atlassian.net/browse/PROJ-1']])
})

test('on the desktop a folding row has a chevron that folds it', () => {
  const folded: [string, boolean][] = []
  const chevron = find(pane(EMPTY, ui, VIEW, { toggle: (key, open) => { folded.push([key, open]) } }), n => n.type === 'Button' && String(n.props.key).startsWith('chevron:'))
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
  const registry = { ...REGISTRY, lanes: REGISTRY.lanes.map(l => (l.id === 'wt-1' ? { ...l, state: 'passed', prUrl: url } : l)) }
  const signals = { [url]: { ci: 'passed', review: null, reviewers: [], conflicts: false, draft: false, state: 'closed', additions: 0, deletions: 0, files: 0 } as const }
  const l = lines(pane(EMPTY, uiTerminal, { ...VIEW, registry }, { signals: signals as never })).join('\n')
  expect(l).toContain('[✗] #41')
  expect(l).not.toContain('✓ #41')
})

test("the ticket's [prefix] is dropped from the header, which keeps only the title", () => {
  const registry = { ...REGISTRY, plan: { ...REGISTRY.plan!, parent: { key: 'PROJ-1', title: '[Payment Events] Retire the old card readers' } } }
  const l = lines(pane(EMPTY, uiTerminal, { ...VIEW, registry })).join('\n')
  expect(l).toContain('Retire the old card readers')
  expect(l).not.toContain('Payment Events')
})

test('on the desktop the refresh control is one refresh icon button, always shown', () => {
  const desktop = pane(EMPTY, ui, VIEW, { refresh: () => undefined })
  expect(find(desktop, n => n.type === 'Button' && n.props.label === 'Refresh')).toHaveLength(1)
  expect(find(desktop, n => n.type === 'Box' && String(n.props.key).startsWith('reveal:') && n.props.display === 'flex')).toHaveLength(1)
})

test('on the desktop a closed pull request says Closed in a danger tag', () => {
  const url = 'https://github.com/o/r/pull/41'
  const registry = { ...REGISTRY, lanes: REGISTRY.lanes.map(l => (l.id === 'wt-1' ? { ...l, state: 'passed', prUrl: url } : l)) }
  const signals = { [url]: { ci: null, review: null, reviewers: [], conflicts: false, draft: false, state: 'closed', additions: 0, deletions: 0, files: 0 } as const }
  const tag = find(pane(EMPTY, ui, { ...VIEW, registry }, { signals: signals as never }), n => String(n.props.key).startsWith('closed:'))
  expect(tag).toHaveLength(1)
  expect(text(tag[0])).toContain('Closed')
})

test('on the desktop a folding row shows no chevron until hovered', () => {
  const tree = pane(EMPTY, ui, VIEW, {})
  expect(find(tree, n => n.type === 'Box' && String(n.props.key).startsWith('fold:') && n.props.display === 'flex')).toHaveLength(0)
})

test('a closed pull request does not turn its step red', () => {
  const url = 'https://github.com/o/r/pull/41'
  const registry = { ...REGISTRY, lanes: REGISTRY.lanes.map(l => (l.id === 'wt-1' ? { ...l, state: 'passed', prUrl: url } : l)) }
  const signals = { [url]: { ci: null, review: null, reviewers: [], conflicts: false, draft: false, state: 'closed', additions: 0, deletions: 0, files: 0 } as const }
  const l = lines(pane(EMPTY, uiTerminal, { ...VIEW, registry }, { signals: signals as never }))
  expect(l).toContain('├─[◐] PROJ-2 Remove config 0 of 2 merged')
  expect(l.join('\n')).toContain('[✗] #41 Remove the config')
})

test('every row tints under the pointer, the header included', () => {
  const tree = pane(EMPTY, ui, VIEW, { refresh: () => undefined })
  const row = (key: string) => find(tree, n => n.type === 'Box' && n.props.key === `row:${key}`)[0]!
  expect(row('PROJ-1').props.hover).toBeDefined()
  expect(row('PROJ-2').props.hover).toBeDefined()
})

test("in the terminal a row's second line keeps its tree edge: the trunk continues under it", () => {
  const plan = { ...REGISTRY.plan!, tasks: [{ key: 'PROJ-9', title: '[infra] Archive the pipeline', status: 'open' }] }
  const tree = pane(EMPTY, uiTerminal, { ...VIEW, registry: { ...REGISTRY, plan } })
  const trunks = find(tree, n => n.type === 'Text' && String(n.props.key).startsWith('detail-trunk:')).map(n => String(kids(n)[0]))
  expect(trunks.length).toBeGreaterThan(0)
  expect(trunks.every(trunk => /^[│ ]+$/u.test(trunk))).toBe(true)
})

const URL = 'https://github.com/o/r/pull/41'
type Row = { key: string; mtimeMs: number; registry: unknown; facts: Record<string, unknown>; live: string[]; refreshAt: number | null }
const row = (registry: unknown, facts: Record<string, unknown> = {}): Row => ({ key: 'PROJ-1', mtimeMs: 1, registry, facts, live: [], refreshAt: null })
const withUrl = { ...REGISTRY, lanes: REGISTRY.lanes.map(l => (l.id === 'wt-1' ? { ...l, prUrl: URL, repo: '/w/payments-api' } : l)) }

const store = (on: On, rows: Row[], opts: { events?: unknown[]; held?: boolean; gh?: string } = {}) => {
  const calls: [string, Record<string, unknown> | undefined][] = []
  let told = false
  on('mcp.call', (_, e) => {
    calls.push([e.tool, e.args])
    const out = e.tool === 'run_stamps' ? rows.map(r => ({ key: r.key, mtimeMs: r.mtimeMs })) : e.tool === 'status' ? rows.find(r => r.key === (e.args as { key: string }).key) : e.tool === 'events' ? (told ? [] : (told = true, opts.events ?? [])) : e.tool === 'lease' ? { held: opts.held ?? true, owner: 'x', until: 0 } : null
    return { value: { content: [{ type: 'text', text: JSON.stringify(out) }], isError: false } } as never
  })
  on('process.run', (_, e) => {
    const args = e.argv.join(' ')
    const stdout = args.includes('git-common-dir') ? `${COMMON}\n` : args.includes('show-current') ? 'main\n' : e.argv[0] === 'gh' ? opts.gh ?? '' : ''
    return { value: { exitCode: e.argv[0] === 'gh' && !opts.gh ? 1 : 0, stdout, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  on('session.repo', () => ({ value: { root: '/w', remote: 'git@github.com:o/r.git', internal: false, name: 'o/r', id: 'o/r' } }))
  on('fs.read', () => { throw new Error('no such file') })
  on('fs.list', () => ({ value: [] }))
  return calls
}
const factsPut = (calls: [string, Record<string, unknown> | undefined][]) => calls.filter(([t]) => t === 'facts_put').map(([, a]) => a)

test('the pane draws the runs the forge store holds', async ($, on) => {
  watch(on)
  engineStart(on)
  mock.clock(on)
  store(on, [row(withUrl)])
  await $.session.start({ cwd: '/w', surface: 'desktop', isInteractive: true })
  const p = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(lines(await p.drawn()).join('\n')).toContain('Remove config')
  await p.unmount()
})

test('a deploy fact in the store draws under its merged PR', async ($, on) => {
  watch(on)
  engineStart(on)
  mock.clock(on)
  const facts = { [URL]: { teamcity: { facet: { tracks: [{ env: { testing: { state: 'done' }, production: { state: 'pending' } } }] }, readAt: 1, ok: true, why: null } } }
  store(on, [row(withUrl, facts)])
  await $.session.start({ cwd: '/w', surface: 'terminal', isInteractive: true })
  const p = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(lines(await p.drawn()).join('\n')).toContain('[✓] Test passed')
  await p.unmount()
})

test('the poller reads each PR with gh and hands the answer to the store', async ($, on) => {
  watch(on)
  engineStart(on)
  const clock = mock.clock(on)
  const gh = JSON.stringify({ closed: false, statusCheckRollup: [], latestReviews: [], reviewRequests: [], mergeCommit: null })
  const calls = store(on, [row(withUrl)], { gh })
  await $.session.start({ cwd: '/w', surface: 'desktop', isInteractive: true })
  await clock.advance(15_000)
  expect(factsPut(calls)).toContainEqual(expect.objectContaining({ pr_url: URL, adapter: 'github', ok: true }))
})

test('a session without the lease reads nothing', async ($, on) => {
  watch(on)
  engineStart(on)
  const clock = mock.clock(on)
  const calls = store(on, [row(withUrl)], { held: false, gh: '{}' })
  await $.session.start({ cwd: '/w', surface: 'desktop', isInteractive: true })
  await clock.advance(30_000)
  expect(factsPut(calls)).toEqual([])
})

test('an event in the store is one OS notification, then marked seen', async ($, on) => {
  const notified: string[] = []
  watch(on)
  engineStart(on)
  on('ui.notify', (_, e) => { notified.push(e.text); return { value: { isSent: true, channel: 'terminal_bell' } } })
  const clock = mock.clock(on)
  const calls = store(on, [row(withUrl)], { events: [{ id: 3, run: 'PROJ-1', kind: 'deploy', text: 'Remove the config is live in production.' }] })
  await $.session.start({ cwd: '/w', surface: 'desktop', isInteractive: true })
  await clock.advance(15_000)
  expect(notified).toEqual(['Remove the config is live in production.'])
  expect(calls).toContainEqual(['events_seen', { ids: [3] }])
})

test('Refresh asks the store for every run and reads now', async ($, on) => {
  watch(on)
  engineStart(on)
  const clock = mock.clock(on)
  const calls = store(on, [row(withUrl)], { gh: JSON.stringify({ closed: false }) })
  await $.session.start({ cwd: '/w', surface: 'desktop', isInteractive: true })
  await clock.advance(15_000)
  const before = factsPut(calls).length
  await $.command.run({ command: 'forge-pane' } as never)
  expect(calls).toContainEqual(['refresh', { key: 'PROJ-1' }])
  expect(factsPut(calls).length).toBeGreaterThan(before)
})

test('the pane goes on from the state files when the store is not running', async ($, on) => {
  const seen = watch(on)
  engineStart(on)
  mock.clock(on)
  on('mcp.call', () => { throw new Error('no server') })
  serve(on, { 'PROJ-1.json': { mtimeMs: 1, text: json(withLane('wt-2', 'review')) } })
  await $.session.start({ cwd: '/repo', surface: 'desktop', isInteractive: true })
  expect(seen.toasts).toEqual([])
  const p = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(lines(await p.drawn()).join('\n')).toContain('Review and stage the change')
  await p.unmount()
})

const testRunSession = (on: On, worktree: string, results: Record<string, string>) => {
  const registry = { ...REGISTRY, lanes: REGISTRY.lanes.map(l => (l.id === 'wt-2' ? { ...l, worktree } : l)) }
  const stored: unknown[] = []
  const commands: string[] = []
  const argvs: string[][] = []
  mock.env(on, { HOME: '/home/me' })
  on('session.cwd', () => ({ value: `${worktree}/src` }))
  on('session.repo', () => ({ value: { root: '/w', remote: 'git@github.com:o/r.git', internal: false, name: 'o/r', id: 'o/r' } }))
  on('mcp.call', (_, e) => {
    if (e.tool === 'tests_put') stored.push(e.args)
    const out = e.tool === 'run_stamps' ? [{ key: 'PROJ-1', mtimeMs: 1 }] : e.tool === 'status' ? row(registry) : null
    return { value: { content: [{ type: 'text', text: JSON.stringify(out) }], isError: false } } as never
  })
  on('process.run', (_, e) => {
    argvs.push([...e.argv])
    return { value: { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  on('fs.list', (_, e) => ({ value: Object.keys(results).filter(path => path.startsWith(`${e.path}/`))
    .map(path => ({ name: path.slice(e.path.length + 1), kind: 'file', size: 1, mtimeMs: 1, isLink: false })) }))
  on('fs.read', (_, e) => {
    const text = results[e.path]
    if (text === undefined) throw new Error('no such file')
    return { value: text }
  })
  on('tool.call', { tool: 'Bash' } as never, ((_: unknown, e: { command: string }) => { commands.push(e.command); return { result: { stdout: 'ok' } } }) as never)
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
  const l = lines(pane(EMPTY, uiTerminal, undefined, { tracked, folds: { 'tracked:PROJ-13': true } })).join('\n')
  expect(l).toContain('PROJ-12 Retire the card readers 1 of 1 done')
  expect(l).toContain('PROJ-13 Drop the flag Done')
  expect(l).toContain('acme-api #41 merged')
  expect(l).toContain('PROJ-90 Fix the receipt')
  expect(find(pane(EMPTY, ui, undefined, { tracked }), n => n.type === 'Button' && n.props.label === 'PROJ-90')).toHaveLength(0)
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

test('a work item key is bold in its type colour: the story green, its sub-tasks blue', () => {
  const keys = find(pane(EMPTY, ui, VIEW), node => String(node.props.key ?? '').startsWith('ref-text:'))
  const colourOf = (text: string) => keys.find(node => inline(node) === text)?.props
  expect(colourOf('PROJ-1')).toMatchObject({ bold: true, color: mergeTokens().color.success })
  expect(colourOf('PROJ-2')).toMatchObject({ bold: true, color: mergeTokens().color.info })
})

test('in the terminal a work item key is coloured by its type too', () => {
  const keys = find(pane(EMPTY, uiTerminal, VIEW), node => node.type === 'Button' && String(node.props.key ?? '').startsWith('ref:'))
  const colourOf = (label: string) => find(keys.find(node => node.props.label === label), node => node.type === 'Text')[0]?.props.color
  expect(colourOf('PROJ-1')).toBe(mergeTokens().color.success)
  expect(colourOf('PROJ-2')).toBe(mergeTokens().color.info)
})

test('a tree row draws no empty time column or action slot', () => {
  const tree = pane(EMPTY, ui, VIEW)
  expect(find(tree, node => String(node.props.key ?? '').startsWith('meta:'))).toHaveLength(0)
  expect(find(tree, node => String(node.props.key ?? '').startsWith('slot:')).length).toBeLessThanOrEqual(find(tree, node => String(node.props.key ?? '').startsWith('reveal:')).length)
})

test('when TeamCity does not answer, the PR flags it for you and shows no stale steps', () => {
  const facts = { [URL41]: { teamcity: { facet: { tracks: [{ env: { testing: { state: 'done' }, production: { state: 'done' } } }] }, readAt: 1, ok: false, why: 'unreachable' } } }
  const l = lines(pane(EMPTY, uiTerminal, { ...VIEW, registry: merged41, facts } as never)).join('\n')
  expect(l).toContain('[!] TeamCity did not answer')
  expect(l).not.toContain('Test')
  expect(l).not.toContain('Production')
})

const planning = (registry: Record<string, unknown>): View => ({ ...VIEW, registry: { ...REGISTRY, ...registry } as never })

test('a missing piece being planned shows under the story with what is missing', () => {
  const gap = lines(pane(EMPTY, uiTerminal, planning({ gaps: { 0: { gap: 'The cart page still reads the old flag', state: 'planning' }, 1: { gap: 'Done already', state: 'planned' } } }))).join('\n')
  expect(gap).toContain('├─[◐] Planning a missing piece')
  expect(gap).toContain('The cart page still reads the old flag')
  expect(gap).not.toContain('Done already')
  expect(gap).not.toContain('Plan ≡')
  expect(gap).not.toContain('Investigate')
})

test('the story row has only the refresh button at its right, with no last-read time', () => {
  const facts = deployFact([{ env: { testing: { state: 'done' } } }], { readAt: new Date(2026, 11, 17, 10, 42).getTime() / 1000 })
  const l = lines(pane(EMPTY, uiTerminal, { ...VIEW, registry: merged41, facts } as never, { refresh: () => undefined })).join('\n')
  expect(l).not.toContain('Checked')
  expect(l).not.toContain('10:42')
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
  await $.session.start({ cwd: '/w', surface: 'desktop', isInteractive: true })
  const p = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const buttons = find(await p.drawn(), node => node.type === 'Button' && String(node.props?.key ?? '').startsWith('chevron:'))
  expect(buttons.length).toBeGreaterThan(0)
  for (const button of buttons) expect(kids(button).filter(isNode).map(child => child.type)).toEqual(['Box'])
  await p.unmount()
})


test('in the engine\'s own desktop drawing, the refresh icon is centred both ways in its card', async ($, on) => {
  watch(on)
  engineStart(on)
  mock.clock(on)
  store(on, [row(withUrl, {})])
  await $.session.start({ cwd: '/w', surface: 'desktop', isInteractive: true })
  const p = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const icons = find(await p.drawn(), node => node.type === 'Box' && String(node.props?.key ?? '').startsWith('icon:refresh:'))
  expect(icons.length).toBe(1)
  expect([icons[0]!.props.alignItems, icons[0]!.props.justifyContent]).toEqual(['center', 'center'])
  await p.unmount()
})

test('in the engine\'s own desktop drawing, every chevron press target is its 8px glyph plus 4px on every side, 16px square, with the type icon outside it', async ($, on) => {
  watch(on)
  engineStart(on)
  mock.clock(on)
  store(on, [row(withUrl, {})])
  await $.session.start({ cwd: '/w', surface: 'desktop', isInteractive: true })
  const p = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const drawn = await p.drawn()
  const targets = find(drawn, node => node.type === 'Box' && String(node.props?.key ?? '').startsWith('chevron-target:'))
  expect(targets.length).toBeGreaterThan(0)
  for (const target of targets) {
    expect([target.props.width, target.props.height]).toEqual([2, 16 / 18])
    expect(find(target, node => node.type === 'Svg').map(svg => [svg.props.width, svg.props.height])).toEqual([[8, 8]])
  }
  for (const column of find(drawn, node => String(node.props?.key ?? '').startsWith('chevron-col:'))) {
    expect(find(column, node => String(node.props?.key ?? '').startsWith('leading:'))).toEqual([])
  }
  await p.unmount()
})

const iconOf = (tree: TreeNode, key: string): string | undefined =>
  tree.key === key ? tree.icon : tree.children.map(child => iconOf(child, key)).find(Boolean)

const closedOrMerged = (state: 'closed' | 'merged') =>
  ({ ci: null, review: null, reviewers: [], conflicts: false, draft: false, state, additions: 0, deletions: 0, files: 0 }) as never

test('every pull request state draws its own Veneer run-state icon', () => {
  for (const [state, run] of Object.entries(RUN_STATES)) expect([state, STATE_ICON[state as keyof typeof STATE_ICON]]).toEqual([state, run.icon])
})

test('a pull request GitHub reports merged shows the merged icon, and so does its sub-task once all its PRs are merged', () => {
  const url = 'https://github.com/o/r/pull/42'
  const registry = { ...REGISTRY, lanes: REGISTRY.lanes.map(l => (l.id === 'wt-2' ? { ...l, state: 'approved', prNumber: 42, prUrl: url } : l)) }
  const tree = ticketTree(EMPTY, { ...VIEW, registry }, 'vscode', { [url]: closedOrMerged('merged') })
  expect(iconOf(tree, 'S2·1')).toBe('merged')
  expect(iconOf(tree, 'PROJ-3')).toBe('merged')
})

test('a sub-task whose pull requests are all closed shows the closed icon', () => {
  const url = 'https://github.com/o/r/pull/42'
  const registry = { ...REGISTRY, lanes: REGISTRY.lanes.map(l => (l.id === 'wt-2' ? { ...l, state: 'passed', prNumber: 42, prUrl: url } : l)) }
  const tree = ticketTree(EMPTY, { ...VIEW, registry }, 'vscode', { [url]: closedOrMerged('closed') })
  expect(iconOf(tree, 'S2·1')).toBe('closed')
  expect(iconOf(tree, 'PROJ-3')).toBe('closed')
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
