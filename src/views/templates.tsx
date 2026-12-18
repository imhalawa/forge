import type { RenderElement } from 'claude-code'

import type { ForgeReport } from '../../types'
import { kitOf } from './tracker'
import type { Ui } from './band'
import { glyph, roleColor, type IconName, type Role } from './roles'
import { gherkin, plural } from './text'
import { isObject } from '../state/guards'

type Spec = 'text' | 'text?' | 'number' | 'number?' | 'flag?' | readonly string[] | { listOf: Spec | Shape; optional?: boolean }
  | { shapeOf: Shape; optional?: boolean }
type Shape = { readonly [key: string]: Spec }


const isRecord = (value: unknown): value is Record<string, unknown> => isObject(value) && !Array.isArray(value)

const problems = (spec: Spec | Shape, value: unknown, at: string): string[] => {
  if (typeof spec === 'string') {
    const optional = spec.endsWith('?')
    if (value === undefined || value === null) return optional ? [] : [`${at} is missing`]
    const type = spec.replace('?', '')
    if (type === 'text') return typeof value === 'string' && value.trim() !== '' ? [] : [`${at} must be text`]
    if (type === 'number') return typeof value === 'number' && Number.isFinite(value) ? [] : [`${at} must be a number`]
    return typeof value === 'boolean' ? [] : [`${at} must be true or false`]
  }
  if (Array.isArray(spec)) return spec.includes(value as string) ? [] : [`${at} must be one of ${spec.join(', ')}`]
  if ('listOf' in spec) {
    if (value === undefined || value === null) return spec.optional ? [] : [`${at} is missing`]
    if (!Array.isArray(value)) return [`${at} must be a list`]
    return value.flatMap((item, index) => problems(spec.listOf as Spec | Shape, item, `${at}[${index}]`))
  }
  if ('shapeOf' in spec) {
    if (value === undefined || value === null) return spec.optional ? [] : [`${at} is missing`]
    return problems(spec.shapeOf, value, at)
  }
  if (!isRecord(value)) return [`${at} must be an object`]
  return Object.entries(spec as Shape).flatMap(([key, spec]) => problems(spec, value[key], at ? `${at}.${key}` : key))
}

const CHECK_STATES = ['passed', 'running', 'waiting', 'skipped', 'cancelled'] as const
const ENV_STATES = ['done', 'running', 'failed', 'pending'] as const
const CRITERION_STATES = ['passed', 'failed', 'pending'] as const
const ENVS = ['testing', 'acceptance', 'production'] as const

const SHAPES = {
  review: { name: 'text', repo: 'text', files: 'number', rules: { listOf: 'text' }, nothingStaged: 'flag?', worktree: 'text?' },
  commit: { name: 'text', repo: 'text', prTitle: 'text', commit: 'text', files: { listOf: { path: 'text', added: 'number', removed: 'number' } } },
  'rule-start': { name: 'text', n: 'number', total: 'number', rule: 'text' },
  'rule-done': { name: 'text', n: 'number', total: 'number', rule: 'text' },
  'checks-failing': {
    name: 'text', case: ['ours', 'base', 'unknown'], base: 'text?', why: 'text?',
    failing: { listOf: { check: 'text', link: 'text?', count: 'number?', failures: { listOf: { location: 'text?', reason: 'text', count: 'number?' } } } },
    others: { listOf: { check: 'text', state: CHECK_STATES }, optional: true },
  },
  merge: {
    name: 'text', repo: 'text', number: 'number', link: 'text?', base: 'text', checks: { shapeOf: { passed: 'number', total: 'number' } },
    approvals: { shapeOf: { who: { listOf: 'text' }, got: 'number', needed: 'number' }, optional: true },
    method: ['squash', 'merge', 'rebase'], moves: { listOf: 'text', optional: true }, subTask: 'text?',
  },
  merged: {
    name: 'text', repo: 'text', number: 'number', link: 'text?', base: 'text', case: ['clean', 'conflict', 'outside'],
    method: ['squash', 'merge', 'rebase'], moves: { listOf: 'text', optional: true }, subTask: 'text?',
    conflict: { shapeOf: { name: 'text', files: { listOf: 'text' } }, optional: true },
  },
  missing: {
    what: 'text', found: ['building', 'deploying', 'verifying'], foundIn: 'text?', effect: 'text', ticket: 'text',
    needs: { listOf: { kind: ['rule', 'done'], text: 'text' } },
    where: { listOf: { repo: 'text', covered: 'flag?', locations: { listOf: { location: 'text?', reason: 'text' }, optional: true } } },
  },
  'deploy-failed': {
    subTask: 'text', title: 'text', env: ENVS, link: 'text?', step: 'text', reason: 'text',
    envs: { shapeOf: { testing: ENV_STATES, acceptance: ENV_STATES, production: ENV_STATES } },
  },
  'verify-ask': {
    n: 'number', total: 'number', criterion: 'text', steps: { listOf: 'text' }, scenario: { listOf: 'text', optional: true },
    criteria: { listOf: { text: 'text', state: CRITERION_STATES, by: 'text' } },
  },
  'verify-failed': {
    n: 'number', total: 'number', criterion: 'text', found: 'text', source: 'text', link: 'text?', scenario: { listOf: 'text', optional: true },
    criteria: { listOf: { text: 'text', state: CRITERION_STATES, by: 'text' } },
  },
  cleanup: {
    ticket: 'text', sessions: 'number?', closes: { listOf: 'text' },
    removes: { listOf: { repo: 'text', worktrees: { listOf: { name: 'text', what: 'text' } } } },
    keeps: { listOf: { repo: 'text', worktrees: { listOf: { name: 'text', why: 'text' } } }, optional: true },
  },
  done: {
    ticket: 'text', title: 'text', since: 'text',
    subTasks: { listOf: { key: 'text', title: 'text', link: 'text?', prs: { listOf: { number: 'number', name: 'text', link: 'text?' } } } },
    criteria: { listOf: { text: 'text', by: 'text' } },
  },
} as const satisfies Record<string, Shape>

export type TemplateName = keyof typeof SHAPES
export const TEMPLATES = Object.keys(SHAPES) as TemplateName[]

export const checkFill = (template: string, fill: unknown): string[] =>
  template in SHAPES ? problems(SHAPES[template as TemplateName], fill, '') : [`template must be one of ${TEMPLATES.join(', ')}`]

type Fill = Record<string, any>

const endsInSingleS = (word: string) => word.length > 1 && word.toLowerCase().endsWith('s') && !word.toLowerCase().endsWith('ss')
const fails = (check: string) => (endsInSingleS(check) ? 'fail' : 'fails')
const and = (items: string[]) => (items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`)
const SENTENCE_ENDINGS = '.!?'
const sentence = (text: string) => {
  const trimmed = text.trim()
  return trimmed !== '' && SENTENCE_ENDINGS.includes(trimmed.slice(-1)) ? trimmed : `${trimmed}.`
}
const cap = (state: string) => state.charAt(0).toUpperCase() + state.slice(1)
const METHOD: Record<string, (base: string) => string> = {
  squash: base => `Squashed into one commit on ${base}`,
  merge: base => `Merged into ${base} with a merge commit`,
  rebase: base => `Rebased onto ${base}`,
}

type Para = { text: string; link?: { label: string; href?: string } }
type Row = { key: string; icon?: IconName; role?: Role; lead?: string; text: string; mono?: boolean; dim?: boolean; note?: string
  link?: string; count?: number; sub?: string; children?: Row[]; plus?: [number, number] }
type Section = { label?: string; rows: Row[]; wrap?: boolean }

export type Drawn = {
  icon: IconName; role?: Role; title: string; para: Para
  sections: Section[]
  needsYou: boolean; kind: ForgeReport['kind']; state: NonNullable<ForgeReport['state']>
}

const rowLine = (row: Row, ui: Ui, last: boolean[], path: string): RenderElement[] => {
  const { Box, Text } = ui.t
  const kit = kitOf(ui)
  const key = `${path}:${row.key}`
  const where = row.mono && row.text.includes('/') ? { file: row.text.slice(row.text.lastIndexOf('/') + 1), folder: row.text.slice(0, row.text.lastIndexOf('/') + 1) } : null
  const shown = where?.file || row.text
  const figures = [
    ...(row.count !== undefined && row.count > 1 ? [String(row.count)] : []),
    ...(row.note ? [row.note] : []),
    ...(row.plus ? [`+${row.plus[0]} −${row.plus[1]}`] : []),
  ]
  const lines = [
    ...(where ? [<Text key={`folder:${key}`} dimColor mono>{kit.can.draw ? where.folder.replaceAll('/', '/\u200B') : where.folder}</Text>] : []),
    ...(row.sub ? [<Text key={`sub:${key}`} dimColor>{row.sub}</Text>] : []),
  ]
  const me = kit.TreeRow({
    id: `row:${key}`, depth: last.length, last, selected: false,
    name: row.link ? row.lead ?? '' : [row.lead, shown].filter(Boolean).join(' '),
    ...(row.link ? { ref: { text: shown, href: row.link } } : {}),
    ...(figures.length > 0 ? { count: figures.join(' ') } : {}),
    ...(row.icon ? { leading: glyph(row.icon, ui.surface, ui.t, row.role) } : {}),
    ...(lines.length > 0 ? { detail: <Box key={`detail:${key}`} flexDirection="column">{lines}</Box> } : {}),
  })
  const kids = row.children ?? []
  return [me, ...kids.flatMap((child, index) => rowLine(child, ui, [...last, index === kids.length - 1], key))]
}

const wrapRow = (rows: Row[], ui: Ui, key: string): RenderElement => {
  const { Box, Text } = ui.t
  return (
    <Box key={`wrap:${key}`} flexDirection="row" flexWrap="wrap" columnGap={2} marginTop={1}>
      {rows.map(rowItem => (
        <Box key={`item:${key}:${rowItem.key}`} flexDirection="row" columnGap={1}>
          {rowItem.icon && glyph(rowItem.icon, ui.surface, ui.t, rowItem.role)}
          <Text dimColor>{rowItem.text}</Text>
        </Box>
      ))}
    </Box>
  )
}

export const drawCard = (drawn: Drawn, ui: Ui): RenderElement => {
  const { Box, Text, Link } = ui.t
  const indent = 3
  const link = drawn.para.link
  return (
    <Box flexDirection="column">
      <Box key="title" flexDirection="row" columnGap={1} alignItems="flex-start">
        {glyph(drawn.icon, ui.surface, ui.t, drawn.role)}
        <Box flexGrow={1} flexShrink={1} minWidth={0}><Text weight="medium">{drawn.title}</Text></Box>
      </Box>
      <Box key="line" paddingLeft={indent}>
        <Text>
          {link ? drawn.para.text.split('{link}')[0] : drawn.para.text}
          {link && (link.href && Link ? <Link href={link.href} label={link.label} /> : link.label)}
          {link ? drawn.para.text.split('{link}')[1] ?? '' : ''}
        </Text>
      </Box>
      {drawn.sections.map((sectionItem, index) => (
        <Box key={`section:${index}`} flexDirection="column" paddingLeft={indent} marginTop={1}>
          {sectionItem.label && <Text weight="medium">{sectionItem.label}</Text>}
          {sectionItem.wrap ? wrapRow(sectionItem.rows, ui, `s${index}`) : sectionItem.rows.flatMap(row => rowLine(row, ui, [], `s${index}`))}
        </Box>
      ))}
    </Box>
  )
}

const ruleRows = (rules: string[], key: string): Row[] => rules.map((text, index) => ({ key: `${key}${index}`, icon: 'point', text }))

const CHECK_ICON: Record<string, [IconName, Role?]> = {
  passed: ['done'], running: ['progress'], waiting: ['waiting'], skipped: ['skipped'], cancelled: ['cancelled'],
}
const STEP_ICON: Record<string, [IconName, Role?]> = {
  done: ['done'], passed: ['done'], running: ['progress'], failed: ['fail'], pending: ['pending'],
}

const scenarioSection = (fill: Fill) => (fill.scenario?.length
  ? [{ label: 'Scenario', rows: gherkin(fill.scenario).map((step, index): Row => ({ key: `g${index}`, icon: 'point', lead: step.keyword, text: step.text })) }]
  : [])

const criteriaRows = (fill: Fill): Row[] =>
  (fill.criteria as Fill[]).map((fillItem, index) => {
    const current = index === fill.n - 1
    const [icon, role] = current && fillItem.state === 'pending' ? ['you', undefined] as [IconName, undefined] : STEP_ICON[fillItem.state]!
    return { key: `c${index}`, icon, role, text: fillItem.text, note: fillItem.by, dim: !current }
  })

const BUILD: Record<TemplateName, (fill: Fill) => Drawn> = {
  review: fill => ({
    icon: 'you', title: `Review the ${fill.name}`, needsYou: true, kind: 'review', state: 'review',
    para: { text: fill.nothingStaged ? `Nothing is staged yet for the ${fill.name} in ${fill.repo}.` : `${plural(fill.files, 'file')} ready to stage in ${fill.repo}.` },
    sections: [{ label: 'Rules', rows: ruleRows(fill.rules, 'r') }],
  }),
  commit: fill => ({
    icon: 'you', title: `Open a pull request for the ${fill.name}`, needsYou: true, kind: 'review', state: 'review',
    para: { text: `${plural(fill.files.length, 'file')} staged in ${fill.repo}.` },
    sections: [{
      rows: [{
        key: 'pr', icon: 'pr', text: fill.prTitle,
        children: [{
          key: 'commit', icon: 'commit', text: fill.commit,
          children: (fill.files as Fill[]).map((fill, index) => ({ key: `f${index}`, text: fill.path, mono: true, plus: [fill.added, fill.removed] as [number, number] })),
        }],
      }],
    }],
  }),
  'rule-start': fill => ({
    icon: 'progress', title: `Building rule ${fill.n} of ${fill.total} in the ${fill.name}`, needsYou: false, kind: 'progress', state: 'building',
    para: { text: fill.rule }, sections: [],
  }),
  'rule-done': fill => ({
    icon: 'done', title: `Rule ${fill.n} of ${fill.total} holds in the ${fill.name}`, needsYou: false, kind: 'progress', state: 'building',
    para: { text: fill.rule }, sections: [],
  }),
  'checks-failing': fill => {
    const failing = fill.failing as Fill[]
    const names = failing.map(fill => fill.check as string)
    const one = names[0]!
    const base = fill.base ?? 'the base'
    const many = failing.reduce((countItem, fill) => countItem + (fill.count ?? (fill.failures as Fill[]).reduce((match, fill) => match + (fill.count ?? 1), 0)), 0) > 1
    const heads: Record<string, Pick<Drawn, 'icon' | 'title' | 'needsYou' | 'state'> & { para: string }> = {
      ours: { icon: 'fail', title: `${and(names)} ${names.length > 1 ? 'fail' : fails(one)} on the ${fill.name}`, needsYou: false, state: 'failed',
        para: `Forge is fixing ${many ? 'them' : 'it'} and pushes when ${many ? 'they pass' : 'it passes'}.` },
      base: { icon: 'waiting', title: `${and(names)} ${names.length > 1 ? 'fail' : fails(one)} on ${base} too`, needsYou: false, state: 'failed',
        para: `Forge runs ${names.length > 1 ? 'them' : 'it'} again once ${base} passes.` },
      unknown: { icon: 'you', title: `${and(names)} ${names.length > 1 ? 'fail' : fails(one)}, cause unknown`, needsYou: true, state: 'stopped',
        para: fill.why ? sentence(fill.why) : `${cap(base)} never ran ${names.length > 1 ? 'them' : 'it'}, so forge can't compare.` },
    }
    const heading = heads[fill.case]!
    const tree: Row[] = failing.map((fill, index) => ({
      key: `k${index}`, icon: 'fail', text: fill.check, link: fill.link, count: fill.count,
      children: (fill.failures as Fill[]).map((fill, position) => (fill.location
        ? { key: `x${position}`, text: fill.location, mono: true, count: fill.count, sub: sentence(fill.reason) }
        : { key: `x${position}`, text: sentence(fill.reason), dim: true, count: fill.count })),
    }))
    const others = (fill.others ?? []) as Fill[]
    return {
      ...heading, kind: 'ci', para: { text: heading.para },
      sections: [
        { rows: tree },
        ...(others.length ? [{ wrap: true, rows: others.map((fill, index) => ({ key: `o${index}`, icon: CHECK_ICON[fill.state]![0], text: fill.check })) }] : []),
      ],
    }
  },
  merge: fill => {
    const rules: Row[] = [
      { key: 'checks', icon: 'done', text: `${fill.checks.passed} of ${fill.checks.total} checks passed` },
      ...(fill.approvals ? [{ key: 'approvals', icon: 'done' as IconName, text: `Approved by ${and(fill.approvals.who)}, ${fill.approvals.got} of ${fill.approvals.needed} needed` }] : []),
      { key: 'threads', icon: 'done', text: 'Every review thread resolved' },
      { key: 'base', icon: 'done', text: `Up to date with ${fill.base}, no conflicts` },
    ]
    const after: Row[] = [
      { key: 'method', icon: 'merged', role: 'muted', text: METHOD[fill.method]!(fill.base) },
      ...((fill.moves ?? []) as string[]).map((match, index) => ({ key: `m${index}`, icon: 'ship' as IconName, text: `The ${match} moves onto ${fill.base} and its pull request targets ${fill.base}` })),
      ...(fill.subTask ? [{ key: 'sub', icon: 'ticket' as IconName, text: `${fill.subTask} moves to done` }] : []),
    ]
    return {
      icon: 'you', title: `Ready to merge: the ${fill.name}`, needsYou: true, kind: 'merge-ready', state: 'call',
      para: { text: 'Every merge rule is met in {link}.', link: { label: `${fill.repo} #${fill.number}`, href: fill.link } },
      sections: [{ rows: rules }, { label: 'When it merges', rows: after }],
    }
  },
  merged: fill => {
    const conflict = fill.case === 'conflict' ? fill.conflict as Fill | undefined : undefined
    const moves = ((fill.moves ?? []) as string[]).filter(match => match !== conflict?.name)
    const rows: Row[] = [
      ...(fill.case !== 'outside' ? [{ key: 'method', icon: 'done' as IconName, text: METHOD[fill.method]!(fill.base) }] : []),
      ...moves.map((match, index) => ({ key: `m${index}`, icon: 'done' as IconName, text: `The ${match} moved onto ${fill.base}; its checks run again` })),
      ...(conflict ? [{
        key: 'conflict', icon: 'fail' as IconName, text: `The ${conflict.name} conflicts in`,
        children: (conflict.files as string[]).map((item, index) => ({ key: `c${index}`, text: item, mono: true })),
      }] : []),
      ...(fill.subTask ? [{ key: 'sub', icon: 'done' as IconName, text: `${fill.subTask} is done` }] : []),
    ]
    const heads = {
      clean: { icon: 'merged' as IconName, title: `Merged: the ${fill.name}`, para: { text: `{link} is on ${fill.base}.`, link: { label: `${fill.repo} #${fill.number}`, href: fill.link } }, needsYou: false },
      conflict: { icon: 'you' as IconName, title: `Merged, but the ${conflict?.name ?? 'next change'} conflicts with ${fill.base}`,
        para: { text: 'Its pull request now targets {base}, but its commits don\'t apply cleanly.'.replace('{base}', fill.base) }, needsYou: true },
      outside: { icon: 'merged' as IconName, title: `Merged on GitHub: the ${fill.name}`, para: { text: 'Forge saw it merge and carried on from there.' }, needsYou: false },
    }
    const heading = heads[fill.case as keyof typeof heads]
    return { ...heading, kind: 'merged', state: heading.needsYou ? 'stopped' : 'merged', sections: [{ rows }] }
  },
  missing: fill => ({
    icon: 'you', title: `Missing: ${fill.what}`, needsYou: true, kind: 'finding', state: 'stopped',
    para: { text: `Found while ${fill.found === 'building' && fill.foundIn ? `building the ${fill.foundIn}` : fill.found}. Without it, ${sentence(fill.effect)}` },
    sections: [
      { label: 'Needs it', rows: (fill.needs as Fill[]).map((fill, index) => ({ key: `n${index}`, icon: (fill.kind === 'rule' ? 'point' : 'target') as IconName, text: fill.text })) },
      {
        label: 'Where it lives',
        rows: (fill.where as Fill[]).map((fill, index) => ({
          key: `w${index}`, icon: 'folder', text: fill.repo, mono: true, note: fill.covered === false ? 'no sub-task covers this repo' : undefined,
          children: ((fill.locations ?? []) as Fill[]).map((fill, position) => (fill.location
            ? { key: `l${position}`, text: fill.location, mono: true, sub: sentence(fill.reason) }
            : { key: `l${position}`, text: sentence(fill.reason), dim: true })),
        })),
      },
    ],
  }),
  'deploy-failed': fill => {
    const env = fill.env as typeof ENVS[number]
    const live = ENVS.filter(event => fill.envs[event] === 'done')
    const later = ENVS.slice(ENVS.indexOf(env) + 1)
    const where = live.length ? `${fill.title} is live in ${and(live)}.` : `${fill.title} isn't live anywhere yet.`
    const stop = later.length ? ` The chain stopped at ${env}, so ${and(later)} won't start.` : ` The chain stopped at ${env}.`
    return {
      icon: 'you', title: `${cap(env)} deploy failed: ${fill.subTask}`, needsYou: true, kind: 'finding', state: 'failed',
      para: { text: where + stop },
      sections: [
        { label: 'What failed', rows: [{ key: 'deploy', icon: 'fail', text: `Deploy to ${env}`, link: fill.link,
          children: [{ key: 'step', text: fill.step, sub: sentence(fill.reason) }] }] },
        { label: 'Environments', rows: ENVS.map(event => ({ key: event, icon: STEP_ICON[fill.envs[event]]![0], text: cap(event), dim: fill.envs[event] === 'pending' })) },
      ],
    }
  },
  'verify-ask': fill => ({
    icon: 'you', title: `Check in production: done criterion ${fill.n} of ${fill.total}`, needsYou: true, kind: 'finding', state: 'call',
    para: { text: fill.criterion },
    sections: [
      ...scenarioSection(fill),
      { label: 'How to check', rows: ruleRows(fill.steps, 's') },
      { label: 'Done criteria', rows: criteriaRows(fill) },
    ],
  }),
  'verify-failed': fill => ({
    icon: 'you', title: `Doesn't hold in production: done criterion ${fill.n} of ${fill.total}`, needsYou: true, kind: 'finding', state: 'failed',
    para: { text: fill.criterion },
    sections: [
      ...scenarioSection(fill),
      { label: 'What forge found', rows: [{ key: 'found', icon: 'fail', text: sentence(fill.found),
        children: fill.link ? [{ key: 'open', text: `Open in ${fill.source}`, link: fill.link }] : [] }] },
      { label: 'Done criteria', rows: criteriaRows(fill) },
    ],
  }),
  cleanup: fill => {
    const keeps = (fill.keeps ?? []) as Fill[]
    return {
      icon: 'you', title: `Clean up ${fill.ticket}`, needsYou: true, kind: 'finding', state: 'call',
      para: { text: 'Every done criterion holds in production. Forge removes what it made for this ticket. It does not change the tracker.' },
      sections: [
        { label: 'Removes', rows: [
          ...(fill.removes as Fill[]).map((fill, index) => ({ key: `r${index}`, icon: 'folder' as IconName, text: fill.repo, mono: true,
            children: (fill.worktrees as Fill[]).map((fill, position) => ({ key: `w${position}`, icon: 'worktree' as IconName, text: fill.name, mono: true, sub: fill.what })) })),
          ...(fill.sessions ? [{ key: 'sessions', icon: 'session' as IconName, text: `${plural(fill.sessions, 'building session')}, archived` }] : []),
        ] },
        ...(keeps.length ? [{ label: 'Keeps', rows: keeps.map((fill, index) => ({ key: `k${index}`, icon: 'folder' as IconName, text: fill.repo, mono: true,
          children: (fill.worktrees as Fill[]).map((fill, position) => ({ key: `w${position}`, icon: 'worktree' as IconName, role: 'you' as Role, text: fill.name, mono: true, sub: sentence(fill.why) })) })) }] : []),
        ...((fill.closes as string[]).length ? [{ label: 'Marks done', rows: [{ key: 'closes', icon: 'ticket' as IconName, text: and(fill.closes as string[]) }] }] : []),
      ],
    }
  },
  done: fill => ({
    icon: 'done', title: `${fill.ticket} is done`, needsYou: false, kind: 'delivered', state: 'done',
    para: { text: `${fill.title} is live in production since ${fill.since}, every done criterion holds, and everything forge made is cleaned up.` },
    sections: [
      { label: 'Sub-tasks', rows: (fill.subTasks as Fill[]).map((fill, index) => ({ key: `s${index}`, icon: 'done', text: `${fill.key} ${fill.title}`, link: fill.link,
        children: (fill.prs as Fill[]).map((fill, position) => ({ key: `p${position}`, icon: 'merged' as IconName, text: `#${fill.number} the ${fill.name}`, link: fill.link })) })) },
      { label: 'Done criteria', rows: (fill.criteria as Fill[]).map((fill, index) => ({ key: `c${index}`, icon: 'done', text: fill.text, note: fill.by })) },
    ],
  }),
}

export const drawn = (template: TemplateName, fill: Fill): Drawn => BUILD[template](fill)
export const templateCard = (template: TemplateName, fill: Fill, ui: Ui): RenderElement => drawCard(drawn(template, fill), ui)

export const complete = (input: Record<string, unknown>): { report: Record<string, unknown> } | { problems: string[] } => {
  if (input.template === undefined) return { report: input }
  const wrong = checkFill(String(input.template), input.fill)
  if (wrong.length) return { problems: wrong }
  const drawnItem = drawn(input.template as TemplateName, input.fill as Fill)
  const line = drawnItem.para.link ? drawnItem.para.text.replace('{link}', drawnItem.para.link.label) : drawnItem.para.text
  return { report: { ...input, kind: drawnItem.kind, needsYou: drawnItem.needsYou, state: drawnItem.state, title: drawnItem.title, line } }
}
