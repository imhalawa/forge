export type ForgeReport = {
  ticket: string
  lane?: string
  kind: 'planning' | 'started' | 'progress' | 'finding' | 'review' | 'raised'
      | 'comment' | 'ci' | 'merge-ready' | 'merged' | 'restacked' | 'delivered'
  needsYou: boolean
  ask?: string
  title: string
  line: string
  facts?: [string, string][]
  sections?: { label: string; items: string[] }[]
  evidence?: { label: string; text: string }[]
  choices?: { label: string; then: string }[]
  state?: 'pending' | 'building' | 'queue' | 'waits' | 'stopped' | 'review' | 'call'
        | 'open' | 'ci' | 'passed' | 'failed' | 'changes' | 'fixed' | 'approved'
        | 'merged' | 'rebased' | 'done' | 'confirmed'
  pr?: { number: number; base: string; checks?: [passed: number, total: number];
         approvals?: number; fixed?: number }
  step?: string
  session?: string
  template?: string
  fill?: Record<string, unknown>
}

export type LensState = {
  ticket?: string
  title?: string
  planning?: ForgeReport[]
  conductor?: ForgeReport
  lanes: Record<string, ForgeReport>
  feed: ForgeReport[]
  needsYou: string[]
  delivered?: boolean
}

export type PlanRow = {
  pr: string
  subTask: string
  title?: string
  base: string
  criteria?: string[]
  rules?: string[]
  steps?: string[][]
  tests?: string[][]
  dependsOn?: string[]
  slug?: string
  name?: string
  repo?: string
  hold?: string
  mergeAfter?: { pr: string; deployedTo: Environment }
}

export type Lane = {
  id: string
  subTask: string
  pr: string
  branch: string
  base: string
  state: string
  prNumber?: number | null
  dependsOn?: string[]
  runner?: { kind: string; id: string } | null
  readyAt?: string | null
  repo?: string
  worktree?: string
  prUrl?: string | null
  rules?: { done: number[]; now: number | null }
}

export type Registry = {
  parent?: string | null
  plan?: {
    prs: PlanRow[]
    parent?: { key: string; title?: string; type?: 'story' | 'bug' | 'task' }
    trackerUrl?: string
    environments?: Environment[]
    done?: DoneCriterion[]
    tasks?: { key: string; title?: string; status?: string }[]
  }
  lanes: Lane[]
  deploy?: Record<string, Partial<Record<Environment, StepState>>>
  verify?: Record<string, StepState>
  cleanup?: Record<string, CleanupState | boolean>
  gaps?: Record<string, Gap>
  watchers?: { deploy?: { kind: string; id: string } | null }
}

export type Environment = string
export type Gap = { gap: string; found?: 'implement' | 'deploy' | 'verify'; state: 'planning' | 'planned'; subTasks?: string[] }
export type StepState = 'pending' | 'running' | 'done' | 'failed' | 'passed' | 'waiting'
export type DoneCriterion = { criterion: string; by: 'forge' | 'you'; subTask?: string; source?: string; how?: string; steps?: string[] }
export type CleanupState = { worktrees?: boolean; branches?: boolean; sessions?: boolean; closed?: boolean }

export type Fact = { facet: unknown; readAt: number; ok: boolean; why: string | null; link?: string | null }

export type TestRun = { outcome: string; at: number; agent: string | null }
export type TestRuns = Record<string, Record<string, TestRun>>

export type Registries = {
  dirs?: string[]
  place?: string
  remote?: string | null
  branch?: string
  storeError?: string
  files: Record<string, { path: string; mtimeMs: number; registry: Registry; facts?: Record<string, Record<string, Fact>>; tests?: TestRuns }>
}

export type States = Record<string, Record<string, Record<string, string>>>

export type Reviewer = { login: string; review: string }
export type ReviewThread = { status: 'open' | 'resolved' | 'outdated'; author: string; text: string; url?: string; path?: string; line?: number; severity?: 'low' | 'medium' | 'high' }
export type Signal = {
  ci: string | null
  review: string | null
  reviewers: Reviewer[]
  conflicts: boolean
  draft: boolean
  state: string
  unmapped?: string[]
  additions: number
  deletions: number
  files: number
  mergeCommit?: string | null
  mergedAt?: string | null
  checks?: { passed: number; total: number }
  openThreads?: number
  threads?: ReviewThread[]
  pictures?: Record<string, string>
}

export type Mentions = { scores: Record<string, number>; main?: string; opened: string[]; branch?: string; confirmed?: string[] }
export type TrackedItem = { key: string; summary: string; type: string; status: string; category: string; resolution?: string; parent?: string }
export type LinkedPullRequest = { number: number; title: string; state: string; url: string; repository: string }
export type JiraSource = { server: string; cloudId?: string }
export type Tracking = { source?: JiraSource; site?: string; items: Record<string, TrackedItem>; pullRequests: Record<string, LinkedPullRequest[]>; readAt?: number }

export type Draft = { id: string; path: string; side: 'old' | 'new'; start: number; end: number; code: string; selected?: string; text: string }
export type ChangedFile = { path: string; status: 'added' | 'modified' | 'deleted' | 'renamed'; additions: number; deletions: number; staged: 'none' | 'part' | 'all' }
export type Change = { ticket: string; lane: string; name: string; worktree: string }
export type Review = Change & { path: string; files: ChangedFile[]; diff: string; note: string; drafts: Draft[] }
export type WebComment = Draft & { isOutdated: boolean; isSending: boolean }
export type WebFile = ChangedFile & { diff: string; note: string; version: string; comments: WebComment[] }
export type WebReview = Change & { state: string; isChatOpen: boolean; files: WebFile[] }

export type Settings = { editor?: string; teamcityTokens?: Record<string, string>; muted?: Partial<Record<'app' | 'desktop' | 'terminal', string[]>> }
export type TreeIcon = string
export type TreeNode = {
  key: string; icon: TreeIcon; role?: string; kind?: TreeIcon; type?: TreeIcon; title: string; tone?: 'you' | 'dim'; strong?: boolean; count?: string; note?: string
  ref?: { text: string; href?: string | null }
  steps?: { keyword?: string; text: string }[]
  fold?: { open: boolean }
  signal?: Signal
  deploy?: { chips: unknown[]; note?: string; action?: { label: string; url: string } }
  action?: { label: string; worktree?: string }
  review?: { label: string; worktree?: string }
  avatar?: { login: string; review?: string; picture?: string }
  severity?: ReviewThread['severity']
  pullRequest?: string
  unmapped?: string
  children: TreeNode[]
}
export type ChatMessage = { role: 'you' | 'claude'; text: string; at: number; isRefused?: boolean }
export type ChatSummary = { state: 'working' | 'waiting' | 'idle'; note: string; since: number; done: number | null; last: string }
export type ChatReport = { session: string; state: ChatSummary['state']; note?: string; isDone?: boolean; message?: Omit<ChatMessage, 'at'> }
export type LiveSession = { id: string; cwd: string; branch: string | null; ticket: string | null; seenAt: number; chat?: ChatSummary }
export type AppChat = { session: LiveSession; messages: ChatMessage[]; sending: { id: string; text: string }[] }
export type AppOverview = {
  runs: { key: string; title: string; at: number; isDone: boolean; needsYou: number; failed: number; states: string[]; count?: string; reviews: string[] }[]
  sessions: LiveSession[]
  events: { id: number; run: string; ts: number; kind: string; text: string }[]
  muted?: Settings['muted']
}
export type AppRun = { key: string; stamp: number; tree: TreeNode; breaks: string[]; registry: object; sessions: LiveSession[]; refreshAt: number | null }
export type AppTable = { tables: { name: string; count: number }[]; name: string; columns: string[]; rows: Record<string, string | number | null>[]; count: number; offset: number; pageSize: number }
export type PipelineTrack = { server: string; project: string; track?: string; note?: string; environments?: Record<string, string> }
export type AppConfig = {
  folder: string; settings: Settings; states: States; pipelines: Record<string, PipelineTrack[] | PipelineTrack | { none: true; note?: string }>; jiraSite?: string
  servers: { server: string; token: string; isSet: boolean }[]
}

declare module 'claude-code' {
  interface PluginState {
    forge: { lens: LensState; registries: Registries; signals: Record<string, Signal>; folds: Record<string, boolean>; autoFix: Record<string, string[]>; mentions: Mentions; tracking: Tracking; states: States; review: Review | null; reviewWheel: number }
  }
}
