import { expect, test } from 'claude-code/testing'

import { TOKENS } from '../../src/kit'
import type { ForgeReport } from '../../types'
import { ACCENT } from '../../src/views/band'
import { card } from '../../src/views/card'
import { conductor, lane, SCENARIOS } from './fixtures'

type Node = { type: string; props: Record<string, unknown>; children?: unknown }
const make = (type: string) => (props: Record<string, unknown>) => ({ type, props }) as never
const table = { Box: make('Box'), Text: make('Text'), Svg: make('Svg'), Code: make('Code'), Button: make('Button') } as never
const ui = { surface: 'desktop', t: table } as const
const uiTerminal = { surface: 'terminal', t: table } as const

const kids = (node: Node): unknown[] => {
  const cell = node.children ?? node.props?.children
  return (Array.isArray(cell) ? cell : [cell]).flat(Infinity as 1)
}
const isNode = (value: unknown): value is Node => typeof value === 'object' && value !== null && 'type' in value

const lines = (value: unknown): string[] => {
  if (typeof value === 'string' || typeof value === 'number') return [String(value)]
  if (!isNode(value)) return []
  if (value.type === 'Svg') return []
  if (value.type === 'engine') return ['engine']
  if (value.type === 'Code') return String(value.props.source).split('\n')
  if (value.type === 'Text') return [kids(value).filter(key => typeof key === 'string' || typeof key === 'number').join('')]
  const inner = kids(value).map(lines)
  if (value.props?.flexDirection === 'row') {
    const one = inner.flat().filter(Boolean).join(' ')
    return one ? [one] : []
  }
  return inner.flat()
}
const find = (value: unknown, ok: (node: Node) => boolean): Node[] =>
  isNode(value) ? [...(ok(value) ? [value] : []), ...kids(value).flatMap(key => find(key, ok))] : []

const blocks = (value: unknown) =>
  isNode(value) ? kids(value).filter(isNode).map(node => String(node.props.key ?? '').split(':')[0]) : []
const buttons = (value: unknown) => find(value, node => node.type === 'Button')
const rowCount = (value: unknown) => lines(value).reduce((count, lane) => count + Math.max(1, Math.ceil(lane.length / 40)), 0)

const asking = (count: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11) => SCENARIOS[count].findLast(report => report.needsYou)!
const withItems = (count: number): ForgeReport =>
  conductor('progress', 'Many items', { sections: [{ label: 'Changed', items: Array.from({ length: count }, (_, index) => `file${index + 1}.cs`) }] })
const withEvidenceLines = (count: number): ForgeReport =>
  conductor('progress', 'Long log', { evidence: [{ label: 'dotnet test', text: Array.from({ length: count }, (_, index) => `line ${index + 1}`).join('\n') }] })

test('a card is always drawn in full, expanded or not', () =>
  expect(blocks(card(SCENARIOS[6].at(-1)!, ui))).toEqual(blocks(card(SCENARIOS[6].at(-1)!, ui, true))))

test('a card shows the title, the line, its sections and choices, never facts or evidence', () =>
  expect(blocks(card(SCENARIOS[6].at(-1)!, ui, true))).toEqual(['title', 'line', 'section', 'section', 'choices']))

test('a call card has no tag and no outline: its amber icon says it', () => {
  const tree = card(asking(9), ui) as unknown as Node
  expect(tree.props.borderStyle).toBeUndefined()
  expect(lines(tree)[0]).toBe('PR #41 · ready to merge')
  expect(lines(tree).join(' ')).not.toContain('Your call')
})

test('fyi card has no outline and no tag', () => {
  const tree = card(SCENARIOS[7].at(-1)!, ui) as unknown as Node
  expect(tree.props.borderStyle).toBeUndefined()
  expect(lines(tree).join(' ')).not.toContain('Your call')
})

test('fyi card has no buttons', () => expect(buttons(card(SCENARIOS[7].at(-1)!, ui))).toEqual([]))

test('a section lists every item as a bullet, never "+n more"', () => {
  const lane = lines(card(withItems(5), ui, true))
  expect(lane.filter(item => item.startsWith('• ') && item.includes('file'))).toHaveLength(5)
  expect(lane.some(item => item.includes('more'))).toBe(false)
})

test('evidence never shows on a card', () => {
  const tree = card(asking(2), ui, true)
  expect(find(tree, node => node.type === 'Code')).toEqual([])
  expect(lines(tree)).not.toContain('src/Refunds/RefundHandler.cs:48')
})

test('each choice shows its consequence', () =>
  expect(lines(card(SCENARIOS[5].at(-1)!, ui, true))).toContain('Narrow it — Forge rewrites criterion 2 and goes on'))

test('facts never show on a card', () =>
  expect(lines(card(SCENARIOS[6].at(-1)!, ui, true))).not.toContain('branch PROJ-123-refund-metric'))

test('a card with only a title and line has two blocks', () =>
  expect(blocks(card(conductor('started', 'Refund metric'), ui))).toEqual(['title', 'line']))

test('the terminal card uses the needs-you glyph', () =>
  expect(lines(card(asking(9), uiTerminal))[0]).toBe('\uf0f3 PR #41 · ready to merge'))

test('verdict sections become one checklist under the sentence', () => {
  const report = conductor('planning', 'Sub-tasks: 1 sub-task, 2 stacked PRs', {
    needsYou: true, ask: 'Approve the sub-tasks?', line: 'Add the rule first, then the schema arguments on top.',
    sections: [
      { label: 'Requirements mapped', items: ['Pass'] },
      { label: 'Automated checks', items: ['Pass: criterion 10 is checked by TeamCity steps'] },
      { label: 'Scope', items: ['Fail: one criterion is out of scope'] },
      { label: 'Notes', items: ['Not a verdict'] },
    ],
  })
  expect(lines(card(report, uiTerminal))).toEqual([
    '\uf0f3 Sub-tasks: 1 sub-task, 2 stacked PRs',
    'Add the rule first, then the schema arguments on top.',
    '\uf00c Requirements mapped',
    '\uf00c Automated checks',
    '\uf00d Scope',
    'Notes',
    '• Not a verdict',
  ])
})

test('no Text in a card truncates', () => {
  for (const node of find(card(SCENARIOS[6].at(-1)!, ui), node => node.type === 'Text')) expect(node.props.wrap ?? 'wrap').toBe('wrap')
})

test('only the accent and the icon carry colour', () => {
  const coloured = find(card(asking(5), uiTerminal), node => node.props.color !== undefined || node.props.borderColor !== undefined)
  for (const nodeItem of coloured) expect([ACCENT, 'suggestion', 'warning', ...Object.values(TOKENS.color)]).toContain(nodeItem.props.color ?? nodeItem.props.borderColor)
})

test('every scenario report draws a card on both tables', () => {
  for (const reports of Object.values(SCENARIOS)) {
    for (const report of reports) for (const unit of [ui, uiTerminal]) expect(() => card(report, unit)).not.toThrow()
  }
})

const TOOL = 'mcp__forge__forge_report'
const ROW = (input: unknown, tool = TOOL) => ({
  plugin: 'forge',
  component: 'ToolUse',
  requestId: 'toolu_1',
  props: { tool_use_id: 'toolu_1', tool, input, isRunning: false, isErrored: false, isInterrupted: false },
}) as const
const asked = (...texts: string[]) => ({
  plugin: 'forge',
  component: 'AskUserQuestion',
  requestId: 'toolu_q',
  props: {
    tool: 'AskUserQuestion',
    questions: texts.map(question => ({ question, header: 'Forge', multiSelect: false,
      options: [{ label: 'Yes', description: 'yes' }, { label: 'Not now', description: 'later' }] })),
  },
}) as const
const ASK = asked('Merge PR #41?')

const engine = (on: (...first: never[]) => unknown) =>
  (on as (event: string, hook: ($: any, event: any) => unknown) => void)('ui.render', ($, event) => {
    if (event.component === 'AskUserQuestion') return { type: 'engine', ref: 0 }
    const { Text } = $.ui.resolve(event)
    return <Text>engine</Text>
  })
const quiet = (on: (...first: never[]) => unknown) => {
  const option = on as (event: string, hook: (...first: any[]) => unknown) => void
  option('ui.status', () => ({ value: undefined }))
  option('ui.toast', () => ({ value: undefined }))
  option('audio.play', () => ({ value: undefined }))
  option('ui.open', () => ({ value: { isPlaced: true } }))
}
const report = ($: { tool: { call: (event: never) => Promise<unknown> } }, report: ForgeReport) =>
  $.tool.call({ tool: TOOL, ...report } as never)

test('a forge_report row draws its card on every surface', async ($, on) => {
  engine(on)
  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const row = await $.ui.mount({ ...ROW(SCENARIOS[5].at(-1)), surface } as never)
    expect(lines(await row.drawn()).join(' ')).toContain('Something new in wt-2')
    await row.unmount()
  }
})

test('another tool row is left to the engine', async ($, on) => {
  engine(on)
  const row = await $.ui.mount({ ...ROW({ command: 'ls' }, 'Bash'), surface: 'desktop' } as never)
  expect(lines(await row.drawn())).toEqual(['engine'])
  await row.unmount()
})

test('a forge_report row with a broken input is left to the engine', async ($, on) => {
  engine(on)
  const row = await $.ui.mount({ ...ROW({ ticket: 'PROJ-123' }), surface: 'desktop' } as never)
  expect(lines(await row.drawn())).toEqual(['engine'])
  await row.unmount()
})

test('an interrupted forge_report row is left to the engine', async ($, on) => {
  engine(on)
  const report = ROW(SCENARIOS[5].at(-1))
  const row = await $.ui.mount({ ...report, props: { ...report.props, isInterrupted: true }, surface: 'desktop' } as never)
  expect(lines(await row.drawn())).toEqual(['engine'])
  await row.unmount()
})

const GROUP = (...tools: string[]) => ({
  plugin: 'forge',
  component: 'ToolGroup',
  requestId: 'group_1',
  props: {
    calls: tools.map((tool, index) => ({ tool_use_id: `toolu_${index}`, tool, input: {}, isRunning: false, isErrored: false, isInterrupted: false })),
    isActive: false, isExpanded: false,
  },
}) as const

const foldingEngine = (on: (...first: never[]) => unknown) =>
  (on as (event: string, hook: ($: any, event: any) => unknown) => void)('ui.render', ($, event) => {
    const { Text } = $.ui.resolve(event)
    return <Text>{event.props.isExpanded ? 'unfolded' : 'folded'}</Text>
  })

test('a tool group holding a forge_report unfolds, so its card draws', async ($, on) => {
  foldingEngine(on)
  const group = await $.ui.mount({ ...GROUP('Bash', TOOL), surface: 'terminal' } as never)
  expect(lines(await group.drawn())).toEqual(['unfolded'])
  await group.unmount()
})

test('a tool group without a forge_report stays folded', async ($, on) => {
  foldingEngine(on)
  const group = await $.ui.mount({ ...GROUP('Bash', 'Read'), surface: 'terminal' } as never)
  expect(lines(await group.drawn())).toEqual(['folded'])
  await group.unmount()
})

const RESULT = (tool = TOOL, isErrored = false) => ({
  plugin: 'forge',
  component: 'ToolResult',
  requestId: 'toolu_1',
  props: { tool_use_id: 'toolu_1', tool, output: 'Reported finding for wt-2 · S1·2.', isErrored },
}) as const

test('a forge_report result draws nothing under its card', async ($, on) => {
  engine(on)
  const row = await $.ui.mount({ ...RESULT(), surface: 'desktop' } as never)
  expect(lines(await row.drawn())).toEqual([])
  await row.unmount()
})

test('an errored forge_report result, or another tool\'s, is the engine\'s', async ($, on) => {
  engine(on)
  for (const report of [RESULT(TOOL, true), RESULT('Bash')]) {
    const row = await $.ui.mount({ ...report, surface: 'desktop' } as never)
    expect(lines(await row.drawn())).toEqual(['engine'])
    await row.unmount()
  }
})

const RULE_DONE = { ticket: 'PROJ-123', template: 'rule-done', fill: { name: 'quantity rule', n: 1, total: 2, rule: 'When a, then b.' } }

test('a forge_report row sent as a template draws its template card', async ($, on) => {
  engine(on)
  const row = await $.ui.mount({ ...ROW(RULE_DONE), surface: 'desktop' } as never)
  expect(lines(await row.drawn()).join(' ')).toContain('Rule 1 of 2 holds in the quantity rule')
  await row.unmount()
})

test('forge_report takes a template with right blanks, and refuses wrong ones by name', async ($, on) => {
  quiet(on)
  const ok = await $.tool.call({ tool: TOOL, ...RULE_DONE } as never) as { isError?: boolean }
  expect(ok.isError).toBeFalsy()
  const bad = await $.tool.call({ tool: TOOL, ticket: 'PROJ-123', template: 'rule-done', fill: { name: 'x' } } as never) as { result: string; isError?: boolean }
  expect(bad.isError).toBe(true)
  expect(bad.result).toContain('n is missing')
})

test('the prompt hook passes every prompt on unchanged', async ($, on) => {
  quiet(on)
  ;(on as (event: string, hook: (...first: any[]) => unknown) => void)('prompt.submit', (_$: unknown, event: { text: string }) => ({ text: event.text }))
  for (const text of ['/forge PROJ-123', 'compare PROJ-1 with PROJ-2', 'hello']) {
    expect(await $.prompt.submit({ text } as never)).toMatchObject({ text })
  }
})
