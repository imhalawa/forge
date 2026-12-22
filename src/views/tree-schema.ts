import type { Schema } from '../state/json-schema'

const refs = (...kinds: string[]): Schema => ({ type: 'array', items: { anyOf: kinds.map(kind => ({ $ref: `#/$defs/${kind}` })) } })

type Spec = {
  key: string
  title: Schema
  titleFrom: string
  icon: string[]
  agent?: string[]
  fixed?: string[]
  updates: string[]
  children?: string[]
  count?: string
  extra?: Record<string, Schema>
}

const node = (spec: Spec): Schema => ({
  type: 'object',
  required: ['key', 'icon', 'title', 'children'],
  'x-title-from': spec.titleFrom,
  'x-agent-writes': spec.agent ?? [],
  'x-fixed': spec.fixed ?? [],
  'x-updates': spec.updates,
  properties: {
    key: { type: 'string', pattern: spec.key },
    title: spec.title,
    icon: { enum: spec.icon },
    ...(spec.count ? { count: { type: 'string', pattern: spec.count } } : {}),
    ...spec.extra,
    children: spec.children ? refs(...spec.children) : { type: 'array', maxItems: 0 },
  },
})

const text: Schema = { type: 'string', minLength: 1 }
const workStates = ['pending', 'progress', 'done', 'fail', 'you', 'cancelled']

export const TREE_SCHEMA: Schema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: 'https://github.com/imhalawa/forge/schemas/tree.schema.json',
  title: 'Forge pane tree',
  description: 'One shape per node kind: what it accepts, how it looks, what is fixed, what an agent writes and what redraws it.',
  anyOf: [{ $ref: '#/$defs/story' }, { $ref: '#/$defs/trackedItem' }],
  $defs: {
    story: node({ key: '^[A-Z][A-Z0-9]*-[0-9]+$', title: text, titleFrom: 'Jira summary of the ticket, its [Component] prefix dropped; the plan parent title until Jira is read', icon: ['story', 'bug', 'task', 'done', 'cancelled'], count: '^[0-9]+ of [0-9]+ done$', updates: ['Jira read', 'store write'], children: ['deployNote', 'gap', 'subTask', 'pullRequest', 'review', 'cleanup', 'acceptanceCriteria', 'noCriteria', 'pruned'] }),
    subTask: node({ key: '^[A-Z][A-Z0-9]*-[0-9]+$', title: text, titleFrom: 'Jira summary of the sub-task; the plan row title until Jira is read', icon: workStates, count: '^([0-9]+ of [0-9]+ merged|no pull request)$', updates: ['Jira read', 'store write', 'forge_report'], children: ['pullRequest', 'review', 'acceptanceCriteria', 'cleanup'] }),
    pullRequest: node({ key: '^S[0-9]+·[0-9]+$', title: text, titleFrom: 'the plan row name, at most 5 words', agent: ['name', 'hold', 'mergeAfter'], icon: ['pending', 'hammer', 'queue', 'waits', 'stopped', 'review', 'call', 'pr', 'ci', 'done', 'fail', 'changes', 'fixed', 'approved', 'merged', 'rebased', 'delivered', 'closed', 'waiting', 'pr-draft'], count: '^[0-9]+ of [0-9]+ rules$', fixed: ['Held: <hold>', 'Merges after <name> is in <environment>', 'status line: Ready to merge, Waiting on <who>, Waiting on review', 'size: <files> files +<added> -<removed>'], updates: ['forge_report', 'store write', 'GitHub poll'], children: ['rule', 'checks', 'approvals', 'comments', 'pipelineStep', 'deployNote', 'acceptanceCriteria', 'cleanup'] }),
    review: node({ key: '^S[0-9]+·[0-9]+$', title: { type: 'string', pattern: '^Review and stage( the change|: .+)$' }, titleFrom: 'fixed, with the row name when the sub-task has more than one PR', icon: ['review'], updates: ['forge_report'] }),
    rule: node({ key: '^S[0-9]+·[0-9]+:rule:[0-9]+$', title: text, titleFrom: 'the plan row rule, in full', agent: ['rules', 'steps'], icon: ['pending', 'progress', 'done', 'fail'], updates: ['store write'], children: ['test'] }),
    test: node({ key: ':test:[0-9]+$', title: text, titleFrom: 'the plan row test name', agent: ['tests'], icon: ['pending', 'done', 'fail'], updates: ['test run hook'] }),
    checks: node({ key: ':checks$', title: { const: 'Checks' }, titleFrom: 'fixed', icon: ['done', 'fail', 'progress', 'you'], count: '^[0-9]+ of [0-9]+$', updates: ['GitHub poll'] }),
    approvals: node({ key: ':approvals$', title: { const: 'Approvals' }, titleFrom: 'fixed', icon: ['done', 'fail', 'pending'], count: '^[0-9]+ of [0-9]+$', updates: ['GitHub poll'], children: ['reviewer'] }),
    reviewer: node({ key: ':reviewer:.+$', title: text, titleFrom: 'GitHub login', icon: ['done', 'fail', 'pending'], extra: { avatar: { type: 'object', required: ['login'], properties: { login: text, review: { enum: ['approved', 'changes', 'pending'] }, picture: { type: 'string', pattern: '^data:image/' } } } }, updates: ['GitHub poll'] }),
    comments: node({ key: ':comments$', title: { type: 'string', pattern: '^([0-9]+ open comments?|No open comments)$' }, titleFrom: 'fixed, with the open count', icon: ['you', 'done'], count: '^[0-9]+ resolved or outdated$', extra: { pullRequest: text }, updates: ['GitHub poll'], children: ['comment', 'closedComments'] }),
    closedComments: node({ key: ':comments:closed$', title: { type: 'string', pattern: '^[0-9]+ resolved or outdated$' }, titleFrom: 'fixed, with the count', icon: ['done'], updates: ['GitHub poll'], children: ['comment'] }),
    comment: node({ key: ':comment:[0-9]+$', title: text, titleFrom: 'first line of the first comment of the GitHub thread', icon: ['you', 'done'], count: '^outdated$', extra: { severity: { enum: ['low', 'medium', 'high'] } }, updates: ['GitHub poll'] }),
    pipelineStep: node({ key: ':stage:.+$', title: { type: 'string' }, titleFrom: 'TeamCity build configuration name', icon: ['done', 'progress', 'queue', 'fail', 'you', 'pending'], count: '^(passed|running|queued|failed|waiting for you|not started)( #[0-9]+)?$', extra: { kind: { enum: ['deploy', 'hammer', 'ci'] } }, updates: ['TeamCity poll'] }),
    deployNote: node({ key: ':deploy-note$', title: text, titleFrom: 'forge fixed text for the deploy state; under the story once when several PRs share a token problem', icon: ['you', 'pending'], count: '^[0-9]+ pull requests$', updates: ['TeamCity poll'] }),
    acceptanceCriteria: node({ key: ':criteria$', title: { const: 'Acceptance criteria' }, titleFrom: 'fixed', icon: ['done', 'fail', 'you', 'pending'], count: '^[0-9]+ of [0-9]+$', updates: ['store write'], children: ['criterion'] }),
    criterion: node({ key: '^verify:[0-9]+$', title: text, titleFrom: 'the plan done criterion', agent: ['criterion', 'steps', 'source', 'how'], fixed: ['Forge checks it in <source>'], icon: ['done', 'fail', 'you', 'pending', 'progress'], updates: ['store write'] }),
    gap: node({ key: '^gap:[0-9]+$', title: { const: 'Planning a missing piece' }, titleFrom: 'fixed', agent: ['gap'], icon: ['progress'], updates: ['store write'] }),
    noCriteria: node({ key: '^close:none$', title: { const: 'No done criteria yet: Plan settles them' }, titleFrom: 'fixed', icon: ['you'], updates: ['store write'] }),
    pruned: node({ key: '^close:prune$', title: { const: 'Stale refs pruned' }, titleFrom: 'fixed', icon: ['done', 'pending'], updates: ['store write'] }),
    trackedItem: node({ key: '^tracked:[A-Z][A-Z0-9]*-[0-9]+$', title: text, titleFrom: 'Jira summary, or Not read from Jira yet', icon: ['story', 'bug', 'task', 'ticket', ...workStates], count: '^.+$', fixed: ['x of y done', 'the Jira status word'], updates: ['Jira read'], children: ['trackedPullRequest', 'trackedItem'] }),
    trackedPullRequest: node({ key: '^tracked-pr:https://', title: { enum: ['open', 'merged', 'closed'] }, titleFrom: 'GitHub state of the PR', icon: ['pr', 'merged', 'closed'], updates: ['Jira read', 'GitHub search'] }),
    cleanup: node({ key: ':cleanup$', title: { const: 'Clean up' }, titleFrom: 'fixed', icon: ['done', 'progress', 'pending'], updates: ['store write'] }),
  },
}

