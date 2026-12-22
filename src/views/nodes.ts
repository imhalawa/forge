import type { DoneCriterion, Environment, ForgeReport, LensState, Registry, StepState } from '../../types'
import type { ReviewThread, Signal } from '../adapters/github/parse'
import { humanize } from '../state/registry'
import { finishedWithoutPr, type PullRequest, type View, type WorkItem, workItems } from '../state/tree'
import { type Chip, type Deploy, deployOf } from './deploy'
import { type IconName, RUN_STATES } from '../kit/icons'
import type { Role } from './role'
import { outcomeOf } from '../adapters/tests/runner'
import { stateReader } from '../state/vendor-states'
import { childrenOf, type LinkedPullRequest, type Tracking } from '../adapters/tracking'
import { ticketUrl } from './links'
import { editorCommand, gherkin, type GherkinStep, plural, splitPrefix } from './text'

type PullRequestState = NonNullable<ForgeReport['state']>

export const STATE_ICON = Object.fromEntries(
  Object.entries(RUN_STATES).map(([state, run]) => [state, run.icon]),
) as Record<PullRequestState, IconName>

export type Count = { icon: IconName; text: string; role?: Role; label: string }

export type Node = {
  key: string
  icon: IconName
  role?: Role
  kind?: IconName
  ref?: { text: string; href?: string | null }
  type?: IconName
  title: string
  tone?: 'you' | 'dim'
  strong?: boolean
  count?: string
  meta?: string
  counts?: Count[]
  note?: string
  steps?: GherkinStep[]
  fold?: { open: boolean }
  action?: { label: string; target?: string[]; always: boolean; worktree?: string }
  signal?: Signal
  deploy?: Deploy
  review?: { label: string; target: string[]; worktree?: string }
  avatar?: { login: string; review?: string; picture?: string }
  severity?: ReviewThread['severity']
  pullRequest?: string
  unmapped?: string
  children: Node[]
}

type Signals = Record<string, Signal>
type OwnedCriterion = [DoneCriterion, number]

const WAITING_STATES: ReadonlySet<PullRequestState> = new Set(['pending', 'waits', 'queue'])
const DEFAULT_ENVIRONMENTS: Environment[] = ['testing', 'acceptance', 'production']

export const groupReviews = (node: Node): Node => {
  const reviews = node.children.filter(child => child.icon === 'review' && child.action?.target)
  const others = [...node.children.filter(child => !reviews.includes(child)), ...reviews.flatMap(review => review.children)].map(groupReviews)
  if (!reviews.length) return { ...node, children: others }
  const { target, worktree } = reviews[0]!.action!
  return { ...node, children: others, review: { label: reviews.map(review => review.title).join(', '), target: target!, ...(worktree ? { worktree } : {}) } }
}

const checkIcon = (state: StepState | undefined): IconName =>
  state === 'done' || state === 'passed' ? 'done'
    : state === 'running' ? 'progress'
      : state === 'failed' ? 'fail'
        : state === 'waiting' ? 'you' : 'pending'

const checkedByPerson = (criterion: DoneCriterion) => criterion.by === 'you' || (criterion.by as string) === 'user'

const splitTitle = (title: string | undefined): Pick<Node, 'title' | 'note'> => {
  const { prefix, rest } = splitPrefix(title ?? '')
  return { title: rest, note: prefix }
}

const anyNeedsPerson = (rows: Node[]): boolean => rows.some(row => row.tone === 'you' || anyNeedsPerson(row.children))
const anyFailed = (rows: Node[]): boolean => rows.some(row => row.icon === 'fail' || anyFailed(row.children))
const everyDone = (rows: Node[]) => rows.every(row => row.icon === 'done')
const anyInProgress = (rows: Node[]): boolean => rows.some(row => row.icon === 'progress' || anyInProgress(row.children))

const stageRow = (key: string, title: string, done: boolean, current: boolean, more: Partial<Node> = {}): Node => {
  const children = more.children ?? []
  const needsPerson = anyNeedsPerson(children)
  const failed = !done && anyFailed(children)
  return {
    key, title, strong: current || needsPerson,
    icon: failed ? 'fail' : done ? 'done' : current ? 'progress' : needsPerson ? 'you' : 'pending',
    tone: !done && !current && !needsPerson && !failed ? 'dim' : undefined,
    fold: { open: (current || needsPerson || failed) && children.length > 0 },
    ...more, children,
  }
}

const plainRow = (key: string, title: string, done: boolean): Node =>
  ({ key, icon: done ? 'done' : 'pending', title, tone: done ? undefined : 'dim', children: [] })

const pullRequestName = (view: View, pullRequestItem: string, pullRequests: PullRequest[]) =>
  view.registry.plan?.prs.find(row => row.pr === pullRequestItem)?.name
  ?? humanize(pullRequests.find(pullRequest => pullRequest.pr === pullRequestItem)?.branch, view.key)
  ?? pullRequestItem

const CHECK_ICON: Record<string, IconName> = { passed: 'done', failed: 'fail', running: 'progress' }
const REVIEW_ICON: Record<string, IconName> = { approved: 'done', changes: 'fail' }
const STEP_ROLE: Record<Chip['state'], Role> = { done: 'done', running: 'progress', queued: 'muted', failed: 'failed', waiting: 'you', pending: 'muted' }
const STEP_ICON: Record<Chip['state'], IconName> = { done: 'done', running: 'progress', queued: 'queue', failed: 'fail', waiting: 'you', pending: 'pending' }
const STEP_WORD: Record<Chip['state'], string> = { done: 'passed', running: 'running', queued: 'queued', failed: 'failed', waiting: 'waiting for you', pending: 'not started' }

const STEP_KIND_ICON: Record<string, IconName> = { deploy: 'deploy', build: 'hammer', checks: 'ci' }

const stepKindFromName = (name: string): IconName => {
  const words = name.toLowerCase()
  return words.includes('deploy') ? 'deploy' : words.includes('build') ? 'hammer' : 'ci'
}

const signalRows = (key: string, signal: Signal | undefined, url: string | null | undefined): Node[] => {
  if (!signal || signal.state !== 'open') return []
  const checks: Node[] = signal.ci ? [{
    key: `${key}:checks`, icon: CHECK_ICON[signal.ci] ?? 'you', title: 'Checks',
    count: signal.checks ? `${signal.checks.passed} of ${signal.checks.total}` : undefined,
    tone: signal.ci === 'passed' ? undefined : signal.ci === 'failed' ? undefined : 'dim', children: [],
  }] : []
  const reviewers: Node[] = signal.reviewers.map(reviewer => ({
    key: `${key}:reviewer:${reviewer.login}`, icon: REVIEW_ICON[reviewer.review] ?? 'pending', title: reviewer.login, avatar: { ...reviewer, picture: signal.pictures?.[reviewer.login] },
    tone: REVIEW_ICON[reviewer.review] ? undefined : 'dim', children: [],
  }))
  const approved = signal.reviewers.filter(reviewer => reviewer.review === 'approved').length
  const approvals: Node[] = reviewers.length || signal.review ? [{
    key: `${key}:approvals`, icon: REVIEW_ICON[signal.review ?? ''] ?? 'pending', title: 'Approvals',
    count: reviewers.length ? `${approved} of ${reviewers.length}` : undefined,
    fold: reviewers.length ? { open: signal.review === 'changes' } : undefined, children: reviewers,
  }] : []
  const open = signal.openThreads
  const threads = [...(signal.threads ?? [])].sort((first, second) => THREAD_ORDER.indexOf(first.status) - THREAD_ORDER.indexOf(second.status))
  const threadRows: Node[] = threads.map((thread, index) => ({
    key: `${key}:comment:${index}`, icon: thread.status === 'open' ? 'you' : 'done', title: thread.text || 'No text',
    avatar: { login: thread.author, picture: signal.pictures?.[thread.author] },
    count: thread.status === 'outdated' ? thread.status : undefined,
    ...(thread.severity ? { severity: thread.severity } : {}),
    ...(thread.url ? { ref: { text: thread.path ? `${thread.path.split('/').at(-1)}${thread.line ? `:${thread.line}` : ''}` : 'comment', href: thread.url } } : {}),
    tone: thread.status === 'open' ? undefined : 'dim', children: [],
  }))
  const openRows = threadRows.filter(row => row.icon === 'you')
  const closedRows = threadRows.filter(row => row.icon !== 'you')
  const closedTitle = `${closedRows.length} resolved or outdated`
  const splitClosed = openRows.length > 0 && closedRows.length > 1
  const closedGroup: Node = { key: `${key}:comments:closed`, icon: 'done', title: closedTitle, tone: 'dim', fold: { open: false }, children: closedRows }
  const comments: Node[] = open === undefined ? [] : [{
    key: `${key}:comments`, icon: open > 0 ? 'you' : 'done', title: open > 0 ? plural(open, 'open comment') : 'No open comments',
    count: closedRows.length > 0 && !splitClosed ? closedTitle : undefined, ...(url ? { pullRequest: url } : {}),
    tone: open > 0 ? 'you' : undefined, fold: threadRows.length ? { open: open > 0 } : undefined, children: splitClosed ? [...openRows, closedGroup] : threadRows,
  }]
  return [...checks, ...approvals, ...comments]
}

const THREAD_ORDER = ['open', 'resolved', 'outdated']

const stageRows = (pullRequest: PullRequest, view: View): Node[] => {
  const deploy = pullRequest.state === 'merged' && pullRequest.url ? deployOf(view.facts?.[pullRequest.url]?.teamcity) : undefined
  if (!deploy) return []
  const stages: Node[] = deploy.chips.map(chip => ({
    key: `${pullRequest.pr}:stage:${chip.env}`, icon: STEP_ICON[chip.state], kind: STEP_KIND_ICON[chip.kind ?? ''] ?? stepKindFromName(chip.label), role: STEP_ROLE[chip.state], title: chip.url && !chip.number ? '' : chip.label,
    count: chip.number && !chip.url ? `${STEP_WORD[chip.state]} #${chip.number}` : STEP_WORD[chip.state],
    ...(chip.url ? { ref: { text: chip.number ? `#${chip.number}` : chip.label, href: chip.url } } : {}),
    tone: chip.state === 'pending' ? 'dim' : chip.state === 'waiting' ? 'you' : undefined, children: [],
  }))
  const note: Node[] = deploy.note ? [{
    key: `${pullRequest.pr}:deploy-note`, icon: deploy.failed ? 'you' : deploy.chips.some(chip => chip.state === 'waiting') ? 'you' : 'pending',
    title: deploy.note, ...(deploy.help ? { note: deploy.help } : {}), ...(deploy.failed ? { tone: 'you' as const, strong: true } : {}),
    ...(deploy.action ? { deploy: { chips: [], action: deploy.action } } : {}), ...(deploy.isUnmapped && pullRequest.url ? { unmapped: pullRequest.url } : {}), children: [],
  }] : []
  return [...stages, ...note]
}

const withoutSharedTokenNotes = (items: WorkItem[], view: View): { rows: Node[]; view: View } => {
  const affected = new Map<string, { deploy: Deploy; urls: Set<string> }>()
  for (const { url, state, dropped } of items.flatMap(item => item.prs)) {
    const deploy = !dropped && state === 'merged' && url ? deployOf(view.facts?.[url]?.teamcity) : undefined
    if (!url || !deploy?.note || !deploy.action) continue
    const name = `${deploy.note} ${deploy.action.url}`
    affected.set(name, { deploy, urls: new Set([...(affected.get(name)?.urls ?? []), url]) })
  }
  const shared = [...affected.values()].filter(({ urls }) => urls.size > 1)
  const hidden = new Set(shared.flatMap(({ urls }) => [...urls]))
  return {
    rows: shared.map(({ deploy, urls }, index) => ({
      key: `shared:${index}:deploy-note`, icon: 'you', title: deploy.note!, tone: 'you', strong: true, count: `${urls.size} pull requests`,
      ...(deploy.help ? { note: deploy.help } : {}), deploy: { chips: [], action: deploy.action! }, children: [],
    })),
    view: { ...view, facts: Object.fromEntries(Object.entries(view.facts ?? {}).filter(([url]) => !hidden.has(url))) },
  }
}

const pullRequestRow = (pullRequest: PullRequest, view: View, only: boolean, editor: string, signals: Signals, tail: Node[]): Node => {
  const signal = pullRequest.url ? signals[pullRequest.url] : undefined
  const head = pullRequestHead(pullRequest, view, only, editor, signal)
  const children = [...head.children, ...signalRows(pullRequest.pr, signal, pullRequest.url), ...stageRows(pullRequest, view), ...tail]
  if (!children.length) return head
  return { ...head, children, fold: { open: pullRequest.state !== 'merged' || !everyDone(children) } }
}

const pullRequestHead = (pullRequest: PullRequest, view: View, only: boolean, editor: string, signal: Signal | undefined): Node => {
  const planRow = view.registry.plan?.prs.find(row => row.pr === pullRequest.pr)
  const lane = view.registry.lanes.find(candidate => candidate.pr === pullRequest.pr && candidate.state !== 'dropped')
  const name = planRow?.name ?? humanize(pullRequest.branch, view.key) ?? pullRequest.pr
  const reference = pullRequest.number ? { text: `#${pullRequest.number}`, href: pullRequest.url } : undefined

  if (pullRequest.state === 'review' && !pullRequest.number) {
    const target = lane?.worktree ? editorCommand(lane.worktree, editor) : null
    return {
      key: pullRequest.pr, icon: 'review', title: only ? 'Review and stage the change' : `Review and stage: ${name}`,
      tone: 'you', action: target ? { label: 'Review in the editor', target, always: true, worktree: lane!.worktree! } : undefined, children: [],
    }
  }

  const target = lane?.worktree && pullRequest.state !== 'merged' ? editorCommand(lane.worktree, editor) : null
  const waitsFor = planRow?.mergeAfter && view.registry.plan?.prs.find(row => row.pr === planRow.mergeAfter!.pr)
  const heldBecause = pullRequest.state !== 'merged' && (planRow?.hold || waitsFor)
    ? (planRow?.hold ? `Held: ${planRow.hold}` : `Merges after ${waitsFor?.name ?? planRow!.mergeAfter!.pr} is in ${planRow!.mergeAfter!.deployedTo}`)
    : undefined
  if (heldBecause) {
    return { key: pullRequest.pr, icon: 'waiting', ref: reference, title: name, tone: 'dim', note: heldBecause, signal, children: [] }
  }

  const closed = signal?.state === 'closed'
  const ruleTexts = planRow?.rules ?? planRow?.criteria ?? []
  const allRules = lane && pullRequest.state !== 'merged'
    ? ruleRows(pullRequest.pr, ruleTexts, planRow?.steps ?? [], lane.rules, planRow?.tests ?? [], view.tests?.[pullRequest.pr] ?? {})
    : []
  const rules = lane?.state === 'building' || allRules.some(rule => rule.icon === 'fail') ? allRules : []
  const rulesDone = rules.filter(rule => rule.icon === 'done').length
  return {
    key: pullRequest.pr, icon: signal?.state === 'merged' ? 'merged' : closed ? 'closed' : signal?.draft ? 'pr-draft' : STATE_ICON[pullRequest.state], ref: reference, title: name,
    tone: pullRequest.needsYou ? 'you' : WAITING_STATES.has(pullRequest.state) ? 'dim' : undefined,
    count: rules.length > 0 ? `${rulesDone} of ${rules.length} rules` : undefined,
    fold: rules.length > 0 ? { open: true } : undefined,
    action: target ? { label: 'Open in the editor', target, always: false } : undefined,
    signal: pullRequest.state !== 'merged' ? signal : undefined, children: rules,
  }
}

const TEST_ICON: Record<string, IconName> = { passed: 'done', failed: 'fail', skipped: 'pending' }

const METHOD_NAME = /^[\w.]+$/u
const CAMEL_HUMP = /(?<=[a-z0-9])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])/u

export const readableTestName = (name: string): string => {
  if (!METHOD_NAME.test(name)) return name
  const method = name.split('.').at(-1) ?? name
  const parts = method.split('_').filter(Boolean).map(part => part.split(CAMEL_HUMP).map(word => (/^[A-Z]([a-z]|$)/u.test(word) ? word.toLowerCase() : word)).join(' '))
  const sentence = parts.join(parts.some(part => part.includes(' ')) ? ', ' : ' ')
  return sentence.charAt(0).toUpperCase() + sentence.slice(1)
}

const testRows = (ruleKey: string, names: string[], results: Record<string, { outcome: string }>): Node[] =>
  names.map((name, testIndex) => {
    const outcome = outcomeOf(name, results)
    return {
      key: `${ruleKey}:test:${testIndex}`, icon: outcome ? TEST_ICON[outcome]! : 'pending', title: readableTestName(name),
      tone: outcome === 'failed' ? undefined : 'dim', note: outcome === 'skipped' ? 'Skipped' : outcome ? undefined : 'Not run yet', children: [],
    }
  })

const ruleRows = (
  pullRequest: string, rules: string[], steps: string[][], progress: { done: number[]; now: number | null } | undefined,
  tests: string[][], results: Record<string, { outcome: string }>,
): Node[] =>
  rules.map((rule, ruleIndex) => {
    const key = `${pullRequest}:rule:${ruleIndex}`
    const children = testRows(key, tests[ruleIndex] ?? [], results)
    const failed = children.some(child => child.icon === 'fail')
    const passed = children.length > 0 && children.every(child => child.icon === 'done')
    const done = !failed && (children.length > 0 ? passed : progress?.done.includes(ruleIndex) ?? false)
    const now = !done && !failed && progress?.now === ruleIndex
    const open = now || failed
    return {
      key, icon: failed ? 'fail' : done ? 'done' : now ? 'progress' : 'pending', title: rule, strong: now,
      tone: now || failed ? undefined : 'dim', ...(open ? { steps: gherkin(steps[ruleIndex]) } : {}),
      fold: children.length > 0 ? { open } : undefined, children,
    }
  })

const scenarioRow = ([criterion, index]: OwnedCriterion, registry: Registry, live: boolean): Node => {
  const checked = registry.verify?.[String(index)]
  const waitingForPerson = checkedByPerson(criterion) && live && checked !== 'passed' && checked !== 'failed'
  const checker = checkedByPerson(criterion) ? [] : [`Forge checks it${criterion.source ? ` in ${criterion.source}` : ''}`]
  return {
    key: `verify:${index}`, icon: waitingForPerson ? 'you' : checkIcon(checked), title: criterion.criterion,
    tone: waitingForPerson ? 'you' : !checked || checked === 'pending' ? 'dim' : undefined,
    steps: gherkin(criterion.steps), note: checker.join('\n') || undefined, children: [],
  }
}


const criteriaRow = (key: string, verify: Node[]): Node[] => {
  if (!verify.length) return []
  const met = verify.filter(row => row.icon === 'done').length
  const failed = anyFailed(verify)
  const waiting = verify.some(row => row.icon === 'you')
  const allMet = met === verify.length
  return [{
    key: `${key}:criteria`, icon: failed ? 'fail' : allMet ? 'done' : waiting ? 'you' : 'pending', title: 'Acceptance criteria',
    count: `${met} of ${verify.length}`, ...(failed || allMet || waiting ? {} : { tone: 'dim' as const }), fold: { open: !allMet }, children: verify,
  }]
}

const workItemRow = (item: WorkItem, view: View, criteria: DoneCriterion[], lastEnvironment: Environment, editor: string, signals: Signals): Node => {
  const registry = view.registry
  const firstLive = item.prs.find(pullRequest => !pullRequest.dropped)
  const heading = {
    key: item.key, ref: { text: item.key, href: item.url }, type: 'task' as IconName,
    ...splitTitle(view.jira?.[item.key]?.summary || item.title || (firstLive && pullRequestName(view, firstLive.pr, item.prs))),
  }
  const owned = criteria.flatMap((criterion, index): OwnedCriterion[] => (criterion.subTask === item.key ? [[criterion, index]] : []))
  const cleanup = registry.cleanup?.[item.key]
  const cleaned = typeof cleanup === 'object' && !!cleanup.worktrees && !!cleanup.branches && !!cleanup.closed

  if (item.manual) {
    const done = finishedWithoutPr(item, stateReader(view.states ?? {}))
    const verify = owned.map(criterion => scenarioRow(criterion, registry, done))
    return withJiraState({ ...heading, icon: done && everyDone(verify) ? 'done' : 'pending', count: 'no pull request', tone: done ? undefined : 'dim', children: criteriaRow(item.key, verify) }, view.jira?.[item.key])
  }

  const pullRequests = item.prs.filter(pullRequest => !pullRequest.dropped)
  const merged = pullRequests.length > 0 && pullRequests.every(pullRequest => pullRequest.state === 'merged')
  const shipped = registry.deploy?.[item.key]?.[lastEnvironment] === 'done'
  const verify = owned.map(criterion => scenarioRow(criterion, registry, shipped))
  const tail = [...criteriaRow(item.key, verify), ...(cleaned || cleanup ? [stageRow(`${item.key}:cleanup`, 'Clean up', cleaned, false)] : [])]
  const rows = pullRequests.map((pullRequest, index) =>
    pullRequestRow(pullRequest, view, pullRequests.length === 1, editor, signals, index === pullRequests.length - 1 ? tail : []))
  const active = anyInProgress(rows) || pullRequests.some(pullRequest => pullRequest.needsYou || pullRequest.lane)
  const row = stageRow(item.key, heading.title, merged && shipped && everyDone(verify), active, {
    ref: heading.ref, type: heading.type, note: heading.note, children: rows.length ? rows : tail,
    count: pullRequests.length > 1 ? `${pullRequests.filter(pullRequest => pullRequest.state === 'merged').length} of ${pullRequests.length} merged` : undefined,
  })
  const openWaitsOnPerson = rows.some((pullRequestNode, index) => pullRequests[index]!.state !== 'merged' && anyNeedsPerson([pullRequestNode]))
  return openWaitsOnPerson ? row : withJiraState(row, view.jira?.[item.key])
}

const withJiraState = (row: Node, item: { category: string; resolution?: string } | undefined): Node => {
  if (!item || row.icon === 'fail' || row.icon === 'you') return row
  const icon = statusIcon(item)
  return { ...row, icon, tone: icon === 'pending' || icon === 'cancelled' ? 'dim' : undefined }
}

const gapRows = (registry: Registry): Node[] => {
  const gaps = Object.entries(registry.gaps ?? {}).filter(([, gap]) => gap.state === 'planning').sort(([first], [second]) => Number(first) - Number(second))
  return gaps.map(([index, gap]) => ({
    key: `gap:${index}`, icon: 'progress', strong: true, title: 'Planning a missing piece', note: gap.gap, children: [],
  }))
}

const closeRows = (view: View, criteria: DoneCriterion[], everyItemDone: boolean): Node[] => {
  const registry = view.registry
  const ticketCriteria = criteria.flatMap((criterion, index): OwnedCriterion[] => (criterion.subTask ? [] : [[criterion, index]]))
  const pruned = registry.cleanup?.pruned === true
  if (!ticketCriteria.length && !everyItemDone && !pruned) return []

  const verify = ticketCriteria.map(criterion => scenarioRow(criterion, registry, everyItemDone))
  const rows = [...criteriaRow('close', verify), ...(registry.cleanup ? [plainRow('close:prune', 'Stale refs pruned', pruned)] : [])]
  if (!ticketCriteria.length && everyItemDone && !criteria.length) {
    rows.unshift({ key: 'close:none', icon: 'you', title: 'No done criteria yet: Plan settles them', tone: 'you', children: [] })
  }
  return rows
}

const NOT_READ = 'Not read from Jira yet'

const headerIcon = (view: View, finished: boolean): IconName => {
  const parent = view.jira?.[view.key]
  if (parent?.category === 'done') return statusIcon(parent)
  return finished ? 'done' : parentType(view)
}

const JIRA_TYPE_ICON: Record<string, IconName> = { story: 'story', bug: 'bug', task: 'task' }

const parentType = (view: View): IconName =>
  JIRA_TYPE_ICON[view.jira?.[view.key]?.type ?? ''] ?? view.registry.plan?.parent?.type ?? 'story'

export const ticketTree = (state: LensState, view: View, editor = 'vscode', signals: Signals = {}): Node => {
  const registry = view.registry
  const items = workItems(view, state)
  const criteria = registry.plan?.done ?? []
  const lastEnvironment = (registry.plan?.environments?.length ? registry.plan.environments : DEFAULT_ENVIRONMENTS).at(-1)!
  const tokenNotes = withoutSharedTokenNotes(items, view)
  const itemRows = items.map(item => workItemRow(item, tokenNotes.view, criteria, lastEnvironment, editor, signals))
  const ticketIsItsOwnWorkItem = items.length === 1 && items[0]!.key === view.key
  const itemsDone = itemRows.filter(row => row.icon === 'done').length
  const close = closeRows(view, criteria, items.length > 0 && itemsDone === itemRows.length)
  const heading = splitPrefix(view.jira?.[view.key]?.summary ?? (state.ticket === view.key ? state.title : undefined) ?? registry.plan?.parent?.title ?? '')
  return {
    key: view.key, icon: headerIcon(view, items.length > 0 && itemsDone === itemRows.length && close.every(row => row.icon === 'done')), type: parentType(view), ref: { text: view.key, href: ticketUrl(registry.plan?.trackerUrl, view.key) },
    title: heading.rest || NOT_READ, strong: true,
    count: itemRows.length > 1 ? `${itemsDone} of ${itemRows.length} done` : undefined,
    children: [...tokenNotes.rows, ...gapRows(registry), ...(ticketIsItsOwnWorkItem ? itemRows[0]!.children : itemRows), ...close],
  }
}

const TYPE_ICON: Record<string, IconName> = { story: 'story', bug: 'bug', task: 'task', epic: 'ticket' }
const CATEGORY_ICON: Record<string, IconName> = { done: 'done', progress: 'progress', todo: 'pending' }
const statusIcon = (item: { category: string; resolution?: string } | undefined): IconName =>
  item?.resolution === 'cancelled' ? 'cancelled' : CATEGORY_ICON[item?.category ?? ''] ?? 'pending'
const PULL_REQUEST_ICON: Record<string, IconName> = { merged: 'merged', closed: 'closed', open: 'pr' }

const pullRequestNode = (pullRequest: LinkedPullRequest): Node => ({
  key: `tracked-pr:${pullRequest.url}`, icon: PULL_REQUEST_ICON[pullRequest.state] ?? 'pr',
  ref: { text: `${pullRequest.repository.split('/').at(-1) ?? ''} #${pullRequest.number}`, href: pullRequest.url },
  title: pullRequest.state, tone: 'dim', children: [],
})

const trackedNode = (key: string, tracking: Tracking, depth: number): Node => {
  const item = tracking.items[key]
  const children = depth < 2 ? childrenOf(tracking.items, key).map(child => trackedNode(child.key, tracking, depth + 1)) : []
  const pullRequests = (tracking.pullRequests[key] ?? []).map(pullRequestNode)
  const done = children.filter(child => child.icon === 'done').length
  return {
    key: `tracked:${key}`, type: TYPE_ICON[item?.type ?? ''],
    icon: depth === 0 && item?.category !== 'done' ? TYPE_ICON[item?.type ?? ''] ?? 'ticket' : statusIcon(item),
    ref: { text: key, href: ticketUrl(tracking.site, key) },
    title: item ? item.summary : NOT_READ,
    tone: item ? undefined : 'dim',
    strong: depth === 0,
    count: depth === 0 && children.length > 0 ? `${done} of ${children.length} done` : item ? item.status : undefined,
    fold: depth === 0 ? undefined : { open: false },
    children: [...pullRequests, ...children],
  }
}

export const trackedTree = (key: string, tracking: Tracking): Node => trackedNode(key, tracking, 0)
