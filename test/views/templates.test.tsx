import { expect, test } from 'claude-code/testing'

import { card } from '../../src/views/card'
import { complete, drawn } from '../../src/views/templates'
import { checkFill, TEMPLATES, type TemplateName } from '../../src/views/template-fill'

type Node = { type: string; props: Record<string, unknown>; children?: unknown }
const make = (type: string) => (props: Record<string, unknown>) => ({ type, props }) as never
const table = { Box: make('Box'), Text: make('Text'), Svg: make('Svg'), Code: make('Code'), Link: make('Link') } as never
const desktop = { surface: 'desktop', t: table } as const
const terminal = { surface: 'terminal', t: table } as const

const kids = (node: Node): unknown[] => {
  const cell = node.children ?? node.props?.children
  return (Array.isArray(cell) ? cell : [cell]).flat(Infinity as 1)
}
const isNode = (value: unknown): value is Node => typeof value === 'object' && value !== null && 'type' in value
const words = (value: unknown): string => {
  if (typeof value === 'string' || typeof value === 'number') return String(value)
  if (!isNode(value)) return ''
  if (value.type === 'Link') return String(value.props.label ?? value.props.href)
  if (value.type === 'Svg') return ''
  return kids(value).map(words).join('')
}
const lines = (value: unknown): string[] => {
  if (!isNode(value)) return typeof value === 'string' ? [value] : []
  if (String(value.props?.key).startsWith('name-trunk')) return []
  if (value.type === 'Text' || value.type === 'Link') return [words(value).split('\n')[0]!]
  if (value.type === 'Svg') return []
  const inner = kids(value).map(lines)
  if (value.props?.flexDirection === 'row') {
    const one = inner.flat().filter(Boolean).join(' ')
    return one ? [one] : []
  }
  return inner.flat()
}
const find = (value: unknown, ok: (node: Node) => boolean): Node[] =>
  isNode(value) ? [...(ok(value) ? [value] : []), ...kids(value).flatMap(key => find(key, ok))] : []

const RULES = [
  'When the quantity is 0 or below, the product is not eligible, and the product system is not asked.',
  'Every log line written while judging a request includes the quantity.',
]
const CRITERIA = [
  { text: 'Out-of-range answers are counted', state: 'passed', by: 'forge, Datadog' },
  { text: 'No discount for a basket over the limit', state: 'pending', by: 'you' },
]

export const FILLS: Record<TemplateName, Record<string, unknown>> = {
  review: { name: 'quantity rule', repo: 'orders-api', files: 6, rules: RULES },
  commit: {
    name: 'quantity rule', repo: 'orders-api', prTitle: 'PROJ-200 Judge eligibility on price × quantity',
    commit: 'PROJ-200 Judge eligibility on price × quantity',
    files: [{ path: 'Eligibility/EligibilityRule.cs', added: 48, removed: 12 }, { path: 'Eligibility/EligibilityRuleTests.cs', added: 131, removed: 0 }],
  },
  'rule-start': { name: 'quantity rule', n: 3, total: 6, rule: RULES[0] },
  'rule-done': { name: 'quantity rule', n: 3, total: 6, rule: RULES[0] },
  'checks-failing': {
    name: 'quantity rule', case: 'ours',
    failing: [{ check: 'Tests', link: 'https://tc/4812', count: 38, failures: [
      { location: 'src/EligibilityRuleTests.cs', reason: 'The rule is called without a quantity', count: 35 },
      { location: 'src/FederatedSchemaTests.cs:21', reason: 'The schema snapshot no longer matches' },
      { reason: 'Stopped after 30 minutes without a result' },
    ] }],
    others: [{ check: 'Build', state: 'passed' }, { check: 'Docs', state: 'skipped' }],
  },
  merge: {
    name: 'quantity rule', repo: 'orders-api', number: 212, link: 'https://gh/212', base: 'main',
    checks: { passed: 5, total: 5 }, approvals: { who: ['Sam'], got: 1, needed: 1 }, method: 'squash',
    moves: ['schema change'], subTask: 'PROJ-201',
  },
  merged: {
    name: 'quantity rule', repo: 'orders-api', number: 212, base: 'main', case: 'conflict', method: 'squash',
    moves: ['schema change'], subTask: 'PROJ-201', conflict: { name: 'schema change', files: ['schema/orders.graphql'] },
  },
  missing: {
    what: 'the checkout page never sends a quantity', found: 'building', foundIn: 'quantity rule',
    effect: 'every order is judged as one item', ticket: 'PROJ-200',
    needs: [{ kind: 'rule', text: RULES[0] }, { kind: 'done', text: 'A basket of 3 over the limit is refused' }],
    where: [{ repo: 'checkout-web', covered: false, locations: [{ location: 'src/checkout/eligibility.ts:41', reason: 'Calls the check with the price only' }] }],
  },
  'deploy-failed': {
    subTask: 'PROJ-201', title: 'Judge eligibility on price × quantity', env: 'acceptance', link: 'https://tc/9',
    step: 'Health check', reason: "The service didn't answer on /health within 5 minutes",
    envs: { testing: 'done', acceptance: 'failed', production: 'pending' },
  },
  'verify-ask': {
    n: 2, total: 2, criterion: 'A basket of 3 items over the limit is not offered the discount.',
    steps: ['Add 3 of one item above 700 to the basket.', 'Go to checkout. The discount must not be listed.'], criteria: CRITERIA,
  },
  'verify-failed': {
    n: 1, total: 2, criterion: 'Requests over every price range are counted as out of range.',
    found: '0 counted since the deploy at 15:10, while 2,140 requests were judged', source: 'Datadog', link: 'https://dd/q',
    criteria: [{ ...CRITERIA[0], state: 'failed' }, CRITERIA[1]],
  },
  cleanup: {
    ticket: 'PROJ-200', sessions: 2, closes: [],
    removes: [{ repo: 'orders-api', worktrees: [{ name: 'PROJ-200-quantity-rule', what: 'Worktree, its branch here and on GitHub' }] }],
    keeps: [{ repo: 'checkout-web', worktrees: [{ name: 'PROJ-200-send-quantity', why: '2 changed files not committed' }] }],
  },
  done: {
    ticket: 'PROJ-200', title: 'Add quantity to the eligibility check', since: '15:10',
    subTasks: [{ key: 'PROJ-201', title: 'Judge eligibility', prs: [{ number: 212, name: 'quantity rule' }] }],
    criteria: [{ text: 'Out-of-range answers are counted', by: 'forge, Datadog' }],
  },
}

const report = (template: TemplateName, fill = FILLS[template]) => {
  const done = complete({ ticket: 'PROJ-200', template, fill })
  if (!('report' in done)) throw new Error(done.problems.join('; '))
  return done.report as never
}

test('every template has a sample fill that passes its own check', () => {
  expect(Object.keys(FILLS).sort()).toEqual([...TEMPLATES].sort())
  for (const track of TEMPLATES) expect(checkFill(track, FILLS[track])).toEqual([])
})

test('every template draws on the desktop and the terminal, title first', () => {
  for (const track of TEMPLATES) {
    for (const ui of [desktop, terminal]) expect(lines(card(report(track), ui))[0]!.endsWith(drawn(track, FILLS[track] as never).title)).toBe(true)
  }
})

test('a wrong fill says what is wrong, by path', () => {
  expect(checkFill('review', { name: 'x', repo: 'y', rules: 'no' })).toEqual(['files is missing', 'rules must be a list'])
  expect(checkFill('merge', { ...FILLS.merge, method: 'fast' })).toEqual(['method must be one of squash, merge, rebase'])
  expect(checkFill('nope', {})[0]).toContain('template must be one of')
  expect('problems' in complete({ ticket: 'T', template: 'review', fill: {} })).toBe(true)
})

test('the template writes kind, needsYou, state, title and line', () => {
  expect(report('merge')).toMatchObject({
    kind: 'merge-ready', needsYou: true, state: 'call', title: 'Ready to merge: the quantity rule',
    line: 'Every merge rule is met in orders-api #212.',
  })
  expect(report('rule-done')).toMatchObject({ needsYou: false, title: 'Rule 3 of 6 holds in the quantity rule' })
})

test('review: the rules in full; nothing staged says so', () => {
  const lane = lines(card(report('review'), terminal))
  expect(lane).toContain('6 files ready to stage in orders-api.')
  for (const reportItem of RULES) expect(lane.some(item => item.includes(reportItem))).toBe(true)
  expect(lines(card(report('review', { ...FILLS.review, nothingStaged: true }), terminal)))
    .toContain('Nothing is staged yet for the quantity rule in orders-api.')
})

test('cleanup removes things and touches no ticket: no Marks done section, no promise to resolve', () => {
  const lane = lines(card(report('cleanup', { ...FILLS.cleanup, closes: [] }), terminal)).join('\n')
  expect(lane).not.toContain('Marks done')
  expect(lane).not.toContain('in the tracker')
})

test('commit: a tree from the PR to each staged file with its lines', () => {
  const lane = lines(card(report('commit'), terminal)).join('\n')
  expect(lane).toContain('PROJ-200 Judge eligibility on price × quantity')
  expect(lane).toContain('EligibilityRule.cs +48 −12')
  expect(lane).toContain('Eligibility/')
  expect(lane).toContain('└── ')
})

test('checks failing: the case in the title, every failure listed, a reason with no location', () => {
  const lane = lines(card(report('checks-failing'), terminal))
  expect(lane[0]).toBe('\uf00d Tests fail on the quantity rule')
  expect(lane.join('\n')).toContain('├── EligibilityRuleTests.cs 35\n│   src/')
  expect(lane.join('\n')).toContain('Stopped after 30 minutes without a result.')
  expect(drawn('checks-failing', { ...FILLS['checks-failing'], case: 'base', base: 'main', failing: [{ check: 'Lint', failures: [{ reason: 'x' }] }] } as never).title)
    .toBe('Lint fails on main too')
  expect(drawn('checks-failing', { ...FILLS['checks-failing'], case: 'unknown' } as never)).toMatchObject({ needsYou: true, title: 'Tests fail, cause unknown' })
})

test('merged with a conflict lists the files and needs the person', () => {
  const drawnItem = drawn('merged', FILLS.merged as never)
  expect(drawnItem).toMatchObject({ needsYou: true, title: 'Merged, but the schema change conflicts with main' })
  expect(lines(card(report('merged'), terminal)).join('\n')).toContain('└── orders.graphql\n    schema/')
})

test('deploy failed names where it is live and what will not start', () =>
  expect(lines(card(report('deploy-failed'), terminal)))
    .toContain('Judge eligibility on price × quantity is live in testing. The chain stopped at acceptance, so production won\'t start.'))

test('verify-ask marks only the criterion waiting on the person as theirs', () => {
  const tree = card(report('verify-ask'), desktop)
  const svgs = find(tree, node => node.type === 'Svg').map(node => String(node.props.alt))
  expect(svgs.filter(first => first === 'Needs you')).toHaveLength(2)
})

test('no text in a template card is set below the body size', () => {
  for (const track of TEMPLATES) {
    for (const node of find(card(report(track), desktop), node => node.type === 'Text')) expect(node.props.size ?? 'body').toBe('body')
  }
})

test('links are links: the check, the pull request, the source', () => {
  const hrefs = (track: TemplateName) => find(card(report(track), desktop), node => node.type === 'Link').map(node => node.props.href)
  expect(hrefs('checks-failing')).toEqual(['https://tc/4812'])
  expect(hrefs('merge')).toEqual(['https://gh/212'])
  expect(hrefs('verify-failed')).toEqual(['https://dd/q'])
})
