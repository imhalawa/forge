import { expect, mock, test } from 'claude-code/testing'

import type { ForgeReport, LensState } from '../../types'
import { conductor, lane, laneOf, REGISTRY, SCENARIOS } from './fixtures'
import { ROLES } from './design'
import { pane } from './pane'
import { apply, EMPTY } from '../state/report'
import { ciOf, parseSignal, type Signal, waitingOn } from '../adapters/github/parse'
import { breakable, editorCommand, splitPrefix } from './tracker'
import { tree, type View } from '../state/tree'

// A table of plain-data elements, so a view's tree can be read without a surface.
// A drawn tree (`ui.drawn()`) carries its children beside the props instead.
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

// A Text's strings and its links' labels, in order.
const inline = (k: unknown): string => {
  if (typeof k === 'string' || typeof k === 'number') return String(k)
  if (isNode(k) && k.type === 'Link') return kids(k).map(inline).join('') || String(k.props.label ?? k.props.href)
  if (isNode(k) && k.type === 'Text') return kids(k).map(inline).join('')
  return ''
}

// Each Text is a line, a row Box joins its children into one, a column Box stacks them.
const lines = (v: unknown): string[] => {
  if (typeof v === 'string' || typeof v === 'number') return [String(v)]
  if (!isNode(v)) return []
  if (v.type === 'Svg') return []
  if (v.type === 'Button' && String(v.props.key).startsWith('link:')) return [String(v.props.label)]
  if (v.type === 'Button' && kids(v).some(k => isNode(k) && k.props.underline)) return []   // a pressable label, drawn blue
  if (v.type === 'Text') return [kids(v).map(inline).join('').split('\n')[0]!]   // a tree edge draws its first line here
  const inner = kids(v).map(lines)
  if (v.props?.flexDirection === 'row') {
    // the terminal's tree rows have no gap: their pieces carry their own spaces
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

// The pane

test('pane lane row has icon, name, word, full branch, signals', () => {
  const tree = pane(fold(SCENARIOS[9]), ui)
  expect(rows(tree)[0]).toBe('wt-1 · S1·1 · Your call')
  expect(lines(tree)).toContain('base main · #41 · 7/7 · 2 approvals · all merge rules met')
})

test('pane never truncates the branch', () =>
  expect(lines(pane(fold(SCENARIOS[9]), ui))).toContain('PROJ-123-refund-metric'))

test('planning pane shows three stages', () =>
  expect(rows(pane(fold(SCENARIOS[1]), ui))).toEqual(['Problem · Your review', 'Approach · next', 'Sub-tasks · next']))

test('terminal pane uses glyphs', () =>
  expect(lines(pane(fold(SCENARIOS[9]), uiTerminal))[3]).toMatch(/^▶ wt-1 · S1·1/))

test('pane head: ticket, then the count', () => {
  const l = lines(pane(fold(SCENARIOS[9]), ui))
  expect(l[0]).toBe('PROJ-123 · Refund metric')
  expect(l[1]).toBe('0 of 4 merged · 1 needs you')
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
  expect(lines(pane(fold(SCENARIOS[7]), ui))).toContain('base main · #41 · 5/7 · 1 comment fixed · checks running'))

test('a lane without a PR shows its base and step', () =>
  expect(lines(pane(fold(SCENARIOS[4]), ui))).toContain('base main · criterion 1 of 3'))

test('the pane with no run', () =>
  expect(lines(pane(EMPTY, ui))).toEqual(['No forge run in this session']))

test('a pane that cannot read the forge store says so, and why, above the lens rows', () => {
  const state = fold(SCENARIOS[11])
  const text = lines(pane(state, ui, undefined, { storeError: 'no server answered forge' } as never)).join('\n')
  expect(text).toContain('Forge cannot read its store: no server answered forge')
  expect(lines(pane(state, ui)).join('\n')).not.toContain('cannot read its store')
})

test('the pane once delivered', () =>
  expect(lines(pane(fold(SCENARIOS[11]), ui))[1]).toBe('4 of 4 merged · delivered'))

test('the pane head keeps the first title', () =>
  expect(lines(pane(fold([conductor('started', 'Retry failed refunds'), conductor('delivered', 'PROJ-123 delivered')]), ui))[0])
    .toBe('PROJ-123 · Retry failed refunds'))

test('a lane row shows its session on the signals line', () =>
  expect(lines(pane(fold([conductor('started', 'x'), lane('wt-1', 'progress', 'building', { step: 'criterion 1 of 3', session: 'sess-7f2' })]), ui)))
    .toContain('base main · criterion 1 of 3 · session sess-7f2'))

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

// The hooks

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
  expect(lines(await p.drawn())).toContain('base main · session sess-7f2')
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
  expect(registered.tools).toEqual([expect.objectContaining({ name: 'forge_report', isDeferred: false })])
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
  expect(out.result).toMatch(/shows PROJ-123/)
  expect(seen.toasts).toEqual([])
  const p = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(lines(await p.drawn())).not.toContain('PROJ-123-refund-metric')
  await p.unmount()
})

// The conductor's snapshot: one report per lane on every rebuild, the row it asks on needing you.
// The tracker, from the registry

const VIEW: View = { key: 'PROJ-1', registry: REGISTRY, remote: 'git@github.com:o/r.git' }
const withLane = (id: string, state: string, extra: Record<string, unknown> = {}): View =>
  ({ ...VIEW, registry: { ...REGISTRY, lanes: REGISTRY.lanes.map(l => (l.id === id ? { ...l, state, ...extra } : l)) } })
const links = (v: unknown) => find(v, n => n.type === 'Link').map(n => n.props.href)

test('the tracker shows the steps the run has reached: Plan and Implement; Verify and Clean up not yet; no Deploy step', () =>
  expect(lines(pane(EMPTY, uiTerminal, VIEW))).toEqual([
    '▮ PROJ-1 Retire the old card readers',
    '✓ Plan ≡ 2',
    '◐ Implement ● 1/3 ◐ 2',
    '┬──────────────────────────────',
    '├─[◐] PROJ-2 Remove config',
    '│ ├─[●] #41 Remove the config',
    '│ └─[○] Remove the config docs',
    '└─[◐] PROJ-3 Remove scope',
    '  └─[◐] Wt 2',
  ]))

const URL41 = 'https://github.com/o/r/pull/41'
const deployFact = (tracks: unknown[], over: Record<string, unknown> = {}) => ({ [URL41]: { teamcity: { facet: { tracks }, readAt: 1, ok: true, why: null, ...over } } })
const merged41 = { ...REGISTRY, lanes: REGISTRY.lanes.map(l => (l.id === 'wt-1' ? { ...l, prUrl: URL41 } : l)) }

test('a merged PR carries its own deploy line: each environment with its state', () => {
  const facts = deployFact([{ env: { testing: { state: 'done', build: { number: '7', url: 'https://tc/7' } }, acceptance: { state: 'running' }, production: { state: 'pending' } } }])
  const l = lines(pane(EMPTY, uiTerminal, { ...VIEW, registry: merged41, facts } as never)).join('\n')
  expect(l).toContain('#41 Remove the config ✓ Test ◐ Acceptance ○ Production')
})

test('the build behind an environment is its link', () => {
  const facts = deployFact([{ env: { testing: { state: 'done', build: { number: '7', url: 'https://tc/7' } } } }])
  const desktop = pane(EMPTY, ui, { ...VIEW, registry: merged41, facts } as never)
  expect(find(desktop, n => n.type === 'Link' && n.props.href === 'https://tc/7').map(n => inline(n))).toEqual(['Test'])
  const terminal = pane(EMPTY, uiTerminal, { ...VIEW, registry: merged41, facts } as never)
  expect(find(terminal, n => n.type === 'Button' && String(n.props.key).startsWith('link:dep:')).map(n => n.props.label)).toEqual(['Test'])
})

test('a PR that is not merged has no deploy line, even if a fact exists', () => {
  const registry = { ...merged41, lanes: merged41.lanes.map(l => (l.id === 'wt-1' ? { ...l, state: 'passed' } : l)) }
  const facts = deployFact([{ env: { testing: { state: 'done' } } }])
  expect(lines(pane(EMPTY, uiTerminal, { ...VIEW, registry, facts } as never)).join('\n')).not.toContain('Test')
})

test('a deploy nobody started, and a pipeline that could not be read, are said under the PR', () => {
  const waiting = deployFact([{ env: { testing: { state: 'waiting' }, production: { state: 'pending' } } }])
  expect(lines(pane(EMPTY, uiTerminal, { ...VIEW, registry: merged41, facts: waiting } as never)).join('\n')).toContain('! Test ○ Production')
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
  expect(lines(terminal).join('\n')).toContain('No TeamCity token is set')
})

test("the environments in a deploy line are the ones the pipeline has, not a fixed list", () => {
  const facts = deployFact([{ env: { staging: { state: 'done' }, production: { state: 'pending' } } }])
  const l = lines(pane(EMPTY, uiTerminal, { ...VIEW, registry: merged41, facts } as never)).join('\n')
  expect(l).toContain('✓ Staging ○ Production')
  expect(l).not.toContain('Acceptance')
})

test('Verify checks each done criterion and asks you for yours, once every sub-task is live', () => {
  const registry = {
    ...REGISTRY,
    plan: { ...REGISTRY.plan!, done: [
      { criterion: 'No service calls the scope', by: 'forge', source: 'Datadog' },
      { criterion: 'The settings page still loads', by: 'you' },
    ] },
    deploy: { 'PROJ-2': { testing: 'done', acceptance: 'done', production: 'done' }, 'PROJ-3': { testing: 'done', acceptance: 'done', production: 'done' } },
    verify: { 0: 'passed' },
  } as never
  const l = lines(pane(EMPTY, uiTerminal, { ...VIEW, registry }))
  expect(l.some(x => x.includes('Deploy'))).toBe(false)
  expect(l).toContain('◐ Verify · 1 needs you · 1 yours to check')
  expect(l).toContain('├─[✓] No service calls the scope Forge checks it in Datadog')
  expect(l).toContain('└─[!] The settings page still loads')
})

test('a PR without a name reads its branch in words', () =>
  expect(lines(pane(EMPTY, uiTerminal, VIEW))).toContain('  └─[◐] Wt 2'))

test('in the terminal a change waiting on your review is one ‹› button right before the sub-task name, not a row', () => {
  const tree = pane(EMPTY, uiTerminal, withLane('wt-2', 'review', { worktree: '/r/.worktrees/PROJ-1-wt-2' }))
  expect(lines(tree).join('\n')).not.toContain('Review and stage')
  const review = find(tree, n => n.type === 'Button' && n.props.label === 'Review and stage the change')
  expect(review).toHaveLength(1)
  // a pressable icon is blue and underlined, so it differs from the row's own text
  expect(find(review[0]!, n => n.type === 'Text' && n.props.color === '#0969DA' && n.props.underline === true && kids(n)[0] === '‹›')).toHaveLength(1)
})

test('on the desktop a change waiting on your review is one eye button before the sub-task, not a row', () => {
  const opened: string[][] = []
  const tree = pane(EMPTY, ui, withLane('wt-2', 'review', { worktree: '/r/.worktrees/PROJ-1-wt-2' }), { open: c => { opened.push(c) } })
  expect(find(tree, n => n.type === 'Button' && n.props.label === 'Review and stage the change')).toHaveLength(0)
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
  expect(l).not.toMatch(/Your call|S1·1|S2·1|PROJ-1-wt-1|session|base main/)
})

test('a waiting PR is dim, a dropped one is gone', () => {
  const registry = { ...REGISTRY, lanes: [...REGISTRY.lanes, laneOf('wt-3', 'S1·2', 'PROJ-2', 'pending', { dependsOn: ['wt-2'] })] }
  const tree = pane(EMPTY, uiTerminal, { ...VIEW, registry })
  expect(lines(tree)).toContain('│ └─[◌] Remove the config docs')
  expect(lines(pane(EMPTY, uiTerminal, withLane('wt-2', 'dropped')))).not.toContain('  └─[◐] Wt 2')
})

test('once everything merged, Implement is done and its count is gone', () => {
  const registry = { ...REGISTRY, plan: { ...REGISTRY.plan!, prs: REGISTRY.plan!.prs.slice(0, 1) }, lanes: REGISTRY.lanes.slice(0, 1) }
  const l = lines(pane(EMPTY, uiTerminal, { ...VIEW, registry }))
  expect(l).toContain('✓ Implement ● 1/1')
  expect(l.some(x => x.includes('Deploy'))).toBe(false)
})

test('a PR row carries on-my-watch signals: whose move, checks, reviewers, size', () => {
  const url = 'https://github.com/o/r/pull/41'
  const registry = { ...REGISTRY, lanes: REGISTRY.lanes.map(l => (l.id === 'wt-1' ? { ...l, state: 'passed', prUrl: url } : l)) }
  const signals = { [url]: { ci: 'passing', review: 'APPROVED', reviewers: [{ login: 'sam', review: 'approved' }], conflicts: false, draft: false, state: 'OPEN', additions: 90, deletions: 109, files: 17 } as const }
  const l = lines(pane(EMPTY, uiTerminal, { ...VIEW, registry }, { signals: signals as never }))
  expect(l.join('\n')).toContain('Ready to merge ● ✓sam 17 files +90 −109')
})

test('waiting on: conflicts first, then changes, then ready, then who is asked', () => {
  const base: Signal = { ci: 'passing', review: null, reviewers: [], conflicts: false, draft: false, state: 'OPEN', additions: 0, deletions: 0, files: 0 }
  expect(waitingOn({ ...base, conflicts: true, review: 'APPROVED' })).toEqual(['Conflicts', 'failed'])
  expect(waitingOn({ ...base, review: 'APPROVED' })).toEqual(['Ready to merge', 'done'])
  expect(waitingOn({ ...base, reviewers: [{ login: 'payments-team', review: 'pending' }] })).toEqual(['Waiting on payments-team', 'muted'])
  expect(waitingOn({ ...base, ci: 'failing', review: 'APPROVED' })).toEqual(['Checks failing', 'failed'])
})

test('gh output reads into a signal', () => {
  const s = parseSignal(JSON.stringify({
    reviewDecision: 'APPROVED', latestReviews: [{ author: { login: 'sam' }, state: 'APPROVED' }],
    reviewRequests: [{ slug: 'payments-team' }], statusCheckRollup: [{ status: 'COMPLETED', conclusion: 'SUCCESS' }],
    mergeable: 'MERGEABLE', isDraft: false, state: 'OPEN', additions: 3, deletions: 1, changedFiles: 2,
  }))
  expect(s).toMatchObject({ ci: 'passing', review: 'APPROVED', files: 2 })
  expect(s?.reviewers).toEqual([{ login: 'sam', review: 'approved' }, { login: 'payments-team', review: 'pending' }])
  expect(ciOf([{ status: 'IN_PROGRESS' }])).toBe('running')
  expect(ciOf([{ status: 'COMPLETED', conclusion: 'FAILURE' }])).toBe('failing')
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

// The registry reaches the session: the reminder, the watcher, the views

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

test('a session opened where a run is in flight opens its tree, with no toast or status text', async ($, on) => {
  const seen = watch(on)
  engineStart(on)
  serve(on, { 'PROJ-1.json': { mtimeMs: 1, text: json(withLane('wt-2', 'review')) } })
  await $.session.start({ cwd: '/repo', surface: 'desktop', isInteractive: true })
  expect(seen.opened).toEqual(['forge'])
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
  expect(seen.opened).toEqual(['forge'])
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

test('a building change gets a lower section: every rule in full, ticked off as it goes', () => {
  const plan = { ...REGISTRY.plan!, prs: REGISTRY.plan!.prs.map((r, i) => (i === 0 ? { ...r, name: 'quantity rule', rules: ['When a, then b.', 'When c, then d.', 'When e, then f.'] } : r)) }
  const lanes = REGISTRY.lanes.map((l, i) => (i === 0 ? { ...l, state: 'building', rules: { done: [0], now: 1 } } : l))
  const l = lines(pane(EMPTY, uiTerminal, { ...VIEW, registry: { ...REGISTRY, plan, lanes } }))
  const at = l.indexOf('‹› Building the quantity rule · 1 of 3')
  expect(at).toBeGreaterThan(0)
  expect(l.slice(at + 1, at + 4)).toEqual(['✓ When a, then b.', '◐ When c, then d.', '○ When e, then f.'])
})

test('no change building, no lower section', () =>
  expect(lines(pane(EMPTY, uiTerminal, VIEW)).some(x => x.includes('Building the'))).toBe(false))

test('a sub-task with no pull request shows, and holds Implement open and Verify back until it is done', () => {
  const plan = { ...REGISTRY.plan!, prs: REGISTRY.plan!.prs.slice(0, 1), tasks: [{ key: 'PROJ-9', title: 'Archive the pipeline', status: 'open' }] }
  const registry = { ...REGISTRY, plan, lanes: REGISTRY.lanes.slice(0, 1), deploy: { [REGISTRY.plan!.prs[0]!.subTask]: { testing: 'done', acceptance: 'done', production: 'done' } } } as never
  const l = lines(pane(EMPTY, uiTerminal, { ...VIEW, registry })).join('\n')
  expect(l).toContain('PROJ-9 Archive the pipeline')
  expect(l).toContain('no pull request')
  expect(l).not.toContain('Verify 0 of')
  const doneReg = { ...(registry as object), plan: { ...plan, tasks: [{ key: 'PROJ-9', title: 'Archive the pipeline', status: 'Done' }] } } as never
  expect(lines(pane(EMPTY, uiTerminal, { ...VIEW, registry: doneReg })).join('\n')).toContain('No done criteria yet')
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
  const node = tree(VIEW, asked).flatMap(sub => sub.prs).find(n => n.pr === 'S1·1')!
  expect(node.state).toBe('merged')
  expect(node.needsYou).toBe(false)
})

test('a criterion written as by "user" is the person\'s, like "you"', () => {
  const plan = { ...REGISTRY.plan!, done: [{ criterion: 'The stacks are empty', by: 'user', source: 'AWS', how: 'look' }] } as never
  const l = lines(pane(EMPTY, uiTerminal, { ...VIEW, registry: { ...REGISTRY, plan } }, { folds: { verify: true } } as never)).join('\n')
  expect(l).toContain('yours to check')
  expect(l).not.toContain('Forge checks it in AWS')
})

test('nothing sits in a column at the right: every label is inline or under the title', () => {
  const plan = { ...REGISTRY.plan!, tasks: [{ key: 'PROJ-9', title: '[infra] Archive the pipeline', status: 'open' }] }
  const tree = pane(EMPTY, ui, { ...VIEW, registry: { ...REGISTRY, plan } })
  expect(JSON.stringify(tree)).not.toContain('"key":"right:')
  const l = lines(pane(EMPTY, uiTerminal, { ...VIEW, registry: { ...REGISTRY, plan } })).join('\n')
  expect(l).toContain('PROJ-9 Archive the pipeline · no pull request')
  expect(l).toContain('infra')
})

test('a title\'s [prefix] moves under it, and long words get break points on the desktop', () => {
  expect(splitPrefix('[aws-infra] Remove the stack folders')).toEqual({ prefix: 'aws-infra', rest: 'Remove the stack folders' })
  expect(splitPrefix('No prefix here')).toEqual({ rest: 'No prefix here' })
  expect(breakable('short-word')).toBe('short-word')
  expect(breakable('hosting-and-deployment-reviewers')).toBe('hosting-\u200Band-\u200Bdeployment-\u200Breviewers')
  expect(breakable('PinTerminalsSrvIamRoleArn')).toBe('Pin\u200BTerminals\u200BSrv\u200BIam\u200BRole\u200BArn')
})

test('a step opens and folds on the person\'s toggle', () => {
  const closed = lines(pane(EMPTY, uiTerminal, VIEW, { folds: { implement: false } } as never))
  expect(closed).not.toContain('├─[◐] PROJ-2 Remove config')
  const opened = lines(pane(EMPTY, uiTerminal, VIEW, { folds: { plan: true } } as never))
  expect(opened).toContain('├─[✓] Investigate')
})

test('steps are spaced apart, and a step with a failure inside opens', () => {
  const plan = { ...REGISTRY.plan!, done: [{ criterion: 'The stacks are empty', by: 'forge', source: 'AWS', how: 'look' }] } as never
  const registry = { ...REGISTRY, plan, verify: { 0: 'failed' } } as never
  const tree = pane(EMPTY, ui, { ...VIEW, registry })
  expect(find(tree, n => n.type === 'Box' && n.props.marginTop === 1 && String(n.props.key).startsWith('row:')).map(n => n.props.key))
    .toEqual(['row:implement', 'row:verify'])
  expect(lines(pane(EMPTY, uiTerminal, { ...VIEW, registry })).join('\n')).toContain('└─[✗] The stacks are empty')
})

test('a merged pull request shows no checks, reviewers or size', () => {
  const url = 'https://github.com/o/r/pull/41'
  const registry = { ...REGISTRY, lanes: REGISTRY.lanes.map(l => (l.id === 'wt-1' ? { ...l, prUrl: url } : l)) }
  const signals = { [url]: { ci: 'passing', review: 'APPROVED', reviewers: [], conflicts: false, draft: false, state: 'MERGED', additions: 1, deletions: 2, files: 3 } }
  expect(lines(pane(EMPTY, uiTerminal, { ...VIEW, registry }, { signals: signals as never })).join('\n')).not.toContain('3 files')
})

test('on the terminal a ticket key is a button that opens its URL, and no Link draws the URL after it', () => {
  const opened: string[][] = []
  const tree = pane(EMPTY, uiTerminal, VIEW, { open: c => { opened.push(c) } })
  expect(links(tree)).toEqual([])
  const key = find(tree, n => n.type === 'Button' && n.props.key === 'link:PROJ-1')
  expect(key).toHaveLength(1)
  ;(key[0]!.props.onPress as () => void)()
  expect(opened).toEqual([['open', 'https://example.atlassian.net/browse/PROJ-1']])
})

test('on the desktop the fold chevron is absolute at the row edge, so showing it moves nothing', () => {
  const chevron = find(pane(EMPTY, ui, VIEW), n => String(n.props.key).startsWith('fold:'))
  expect(chevron.length).toBeGreaterThan(0)
  for (const c of chevron) expect(c.props).toMatchObject({ position: 'absolute', display: 'none' })
})

test('a closed pull request waits on nobody and is red', () => {
  const base: Signal = { ci: 'passing', review: null, reviewers: [], conflicts: false, draft: false, state: 'CLOSED', additions: 0, deletions: 0, files: 0 }
  expect(waitingOn(base)).toEqual(['Closed', 'failed'])
})

test('a closed pull request row carries the failed cross, not the lane state', () => {
  const url = 'https://github.com/o/r/pull/41'
  const registry = { ...REGISTRY, lanes: REGISTRY.lanes.map(l => (l.id === 'wt-1' ? { ...l, state: 'passed', prUrl: url } : l)) }
  const signals = { [url]: { ci: 'passing', review: null, reviewers: [], conflicts: false, draft: false, state: 'CLOSED', additions: 0, deletions: 0, files: 0 } as const }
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

test("an open step draws a rule under its title that the tree's trunk starts on; a folded one draws none", () => {
  const rules = (folds: Record<string, boolean>) =>
    lines(pane(EMPTY, uiTerminal, VIEW, { folds } as never)).filter(l => l.startsWith('┬─'))
  expect(rules({})).toHaveLength(1)
  expect(rules({ implement: false })).toHaveLength(0)
})

test('on the desktop the refresh control is a bordered text button; the terminal keeps its labelled one', () => {
  const desktop = pane(EMPTY, ui, VIEW, { refresh: () => undefined })
  expect(find(desktop, n => n.type === 'Button' && n.props.label === 'Refresh')).toHaveLength(1)
  expect(find(desktop, n => n.type === 'Box' && n.props.borderStyle === 'round')).toHaveLength(1)
})

test('on the desktop a closed pull request says Closed on a light red ground', () => {
  const url = 'https://github.com/o/r/pull/41'
  const registry = { ...REGISTRY, lanes: REGISTRY.lanes.map(l => (l.id === 'wt-1' ? { ...l, state: 'passed', prUrl: url } : l)) }
  const signals = { [url]: { ci: null, review: null, reviewers: [], conflicts: false, draft: false, state: 'CLOSED', additions: 0, deletions: 0, files: 0 } as const }
  const pill = find(pane(EMPTY, ui, { ...VIEW, registry }, { signals: signals as never }), n => n.type === 'Text' && n.props.backgroundColor === '#ffebe9')
  expect(pill.map(n => text(n))).toEqual([' Closed '])
})

test('on the desktop the rule under an open step is one 1 px line, and a folding row shows no chevron until hovered', () => {
  const tree = pane(EMPTY, ui, VIEW, {})
  expect(find(tree, n => n.type === 'Svg' && n.props.height === 1)).toHaveLength(1)
  expect(find(tree, n => n.type === 'Box' && String(n.props.key).startsWith('fold:') && n.props.display === 'flex')).toHaveLength(0)
})

test('a closed pull request does not turn its step red', () => {
  const url = 'https://github.com/o/r/pull/41'
  const registry = { ...REGISTRY, lanes: REGISTRY.lanes.map(l => (l.id === 'wt-1' ? { ...l, state: 'passed', prUrl: url } : l)) }
  const signals = { [url]: { ci: null, review: null, reviewers: [], conflicts: false, draft: false, state: 'CLOSED', additions: 0, deletions: 0, files: 0 } as const }
  const l = lines(pane(EMPTY, uiTerminal, { ...VIEW, registry }, { signals: signals as never }))
  expect(l).toContain('◐ Implement ● 0/3 ◐ 3')
  expect(l.join('\n')).toContain('[✗] #41 Remove the config')
})

test('the header row, which holds the Refresh button, does not tint under the pointer; the other rows do', () => {
  const tree = pane(EMPTY, ui, VIEW, { refresh: () => undefined })
  const row = (key: string) => find(tree, n => n.type === 'Box' && n.props.key === `row:${key}`)[0]!
  expect(row('PROJ-1').props.hover).toBeUndefined()
  expect(row('implement').props.hover).toBeDefined()
})

test('in the terminal a wrapped row keeps its tree edge: the trunk continues on every later line', () => {
  const tree = pane(EMPTY, uiTerminal, VIEW)
  const edge = find(tree, n => n.type === 'Text' && String(kids(n)[0]).startsWith('├\n'))
  expect(edge.length).toBeGreaterThan(0)
  expect(String(kids(edge[0]!)[0]).split('\n')[1]).toBe('│')
})


// The forge store: the pane reads runs from it, and the poller writes what the adapters read.

const URL = 'https://github.com/o/r/pull/41'
type Row = { key: string; mtimeMs: number; registry: unknown; facts: Record<string, unknown>; live: string[]; refreshAt: number | null }
const row = (registry: unknown, facts: Record<string, unknown> = {}): Row => ({ key: 'PROJ-1', mtimeMs: 1, registry, facts, live: [], refreshAt: null })
const withUrl = { ...REGISTRY, lanes: REGISTRY.lanes.map(l => (l.id === 'wt-1' ? { ...l, prUrl: URL, repo: '/w/payments-api' } : l)) }

const store = (on: On, rows: Row[], opts: { events?: unknown[]; held?: boolean; gh?: string } = {}) => {
  const calls: [string, Record<string, unknown> | undefined][] = []
  let told = false   // the real store lists an event until it is marked seen; the fake marks it by answering once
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
  expect(lines(await p.drawn()).join('\n')).toContain('✓ Test ○ Production')
  await p.unmount()
})

test('the poller reads each PR with gh and hands the answer to the store', async ($, on) => {
  watch(on)
  engineStart(on)
  const clock = mock.clock(on)
  const gh = JSON.stringify({ state: 'OPEN', statusCheckRollup: [], latestReviews: [], reviewRequests: [], mergeCommit: null })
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
  const calls = store(on, [row(withUrl)], { gh: JSON.stringify({ state: 'OPEN' }) })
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
