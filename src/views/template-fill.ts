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
export const ENVS = ['testing', 'acceptance', 'production'] as const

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
