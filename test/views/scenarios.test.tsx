import { expect, test } from 'claude-code/testing'

import type { ForgeReport, LensState } from '../../types'
import { card } from '../../src/views/card'
import { SCENARIOS } from './fixtures'
import { pane } from '../../src/views/pane'
import { apply, EMPTY } from '../../src/state/report'

type Node = { type: string; props: Record<string, unknown>; children?: unknown }
const make = (type: string) => (props: Record<string, unknown>) => ({ type, props }) as never
const table = { Box: make('Box'), Text: make('Text'), Svg: make('Svg'), Code: make('Code') } as never
const ui = { surface: 'desktop', t: table } as const

const kids = (node: Node): unknown[] => {
  const cell = node.children ?? node.props?.children
  return (Array.isArray(cell) ? cell : [cell]).flat(Infinity as 1)
}
const isNode = (value: unknown): value is Node => typeof value === 'object' && value !== null && 'type' in value

const lines = (value: unknown): string[] => {
  if (typeof value === 'string' || typeof value === 'number') return [String(value)]
  if (!isNode(value) || value.type === 'Svg' || value.type === 'Code') return []
  if (value.type === 'Text') return [kids(value).filter(key => typeof key === 'string' || typeof key === 'number').join('')]
  const inner = kids(value).map(lines)
  if (value.props?.flexDirection === 'row') {
    const one = inner.flat().filter(Boolean).join(' ')
    return one ? [one] : []
  }
  return inner.flat()
}
const text = (value: unknown) => lines(value).join(' ')
const find = (value: unknown, ok: (node: Node) => boolean): Node[] =>
  isNode(value) ? [...(ok(value) ? [value] : []), ...kids(value).flatMap(key => find(key, ok))] : []

const fold = (reports: ForgeReport[]): LensState => reports.reduce(apply, EMPTY)
const nowBox = (lensState: LensState) => find(pane(lensState, ui as never), node => node.props.key === 'now')[0]

type N = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11
const CASES: [N, string | null, string][] = [
  [1, 'Confirm the problem', 'Problem · Your review'],
  [2, 'Close PROJ-123? The refund metric already exists', 'The story may not be needed'],
  [3, 'Approve the 4 sub-tasks', 'Sub-tasks · Your review'],
  [4, null, 'wt-3 · S2·1 · waits'],
  [5, 'Narrow criterion 2?', 'Something new in wt-2'],
  [6, 'Review wt-1 and raise PR', 'wt-1 · S1·1 is ready for your review'],
  [7, null, 'PR #41 · comment fixed'],
  [8, null, 'PR #43 · check failed, not this change'],
  [9, 'Merge PR #41', 'wt-4 · S2·2 · waits'],
  [10, null, 'wt-4 · S2·2 · rebased'],
  [11, null, 'Refund metric'],
]

for (const [count, now, title] of CASES) {
  test(`scenario ${count}`, () => {
    const state = fold(SCENARIOS[count])
    const box = nowBox(state)
    if (now === null) expect(box).toBeUndefined()
    else expect(text(box)).toBe(now)
    const last = state.feed.at(-1) as ForgeReport
    expect(last.title).toBe(title)
    expect(text(card(last, ui as never, true))).toContain(title)
  })
}

const HEADLINES: [N, string, string[], number?][] = [
  [2, 'The story may not be needed', ['Close it — Forge stops and leaves a comment on PROJ-123']],
  [5, 'Something new in wt-2', ['Narrow it — Forge rewrites criterion 2 and goes on']],
  [6, 'wt-1 · S1·1 is ready for your review', ['Raise it — Forge opens PR #41 against main']],
  [9, 'PR #41 · ready to merge', ['Merge — Forge merges PR #41 and rebases wt-3 onto main'], 41],
  [10, 'Stack rebased onto main', ['PR #43 and PR #44 now sit on main after PR #41 merged.'], 43],
]

for (const [countItem, title, has, prNumber] of HEADLINES) {
  test(`scenario ${countItem} headline card`, () => {
    const state = fold(SCENARIOS[countItem])
    const report = state.feed.find(report => report.title === title)
    expect(report).toBeDefined()
    const drawn = text(card(report as ForgeReport, ui as never, true))
    expect(drawn).toContain(title)
    for (const track of has) expect(drawn).toContain(track)
    if (prNumber !== undefined) {
      expect(report?.pr?.number).toBe(prNumber)
      expect(text(pane(state, ui as never))).toContain(`#${prNumber}`)
    }
  })
}
