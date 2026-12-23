import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { ChatReport, Draft, ForgeReport, LensState, Registries, Review, Settings } from '../types'
import { unreadTickets } from './views/presentation'
import { card } from './views/card'
import { pane, PANE } from './views/pane'
import {
  changed, current, discover, type Io, keysIn, laneAt, namedRun, NO_REGISTRIES, POLL_MS, scan, scanStore, signalsOf, transitions,
} from './state/registry'
import { accepts, apply, clean, EMPTY, KINDS } from './state/report'
import { complete } from './views/templates'
import { TOOL_PATH } from './adapters/github/github'
import type { Signal } from './adapters/github/parse'
import { callServer, callStore, StoreRefusal, storeOver } from './adapters/store'
import { parseResults, reportLocations, withReporters } from './adapters/tests/runner'
import { type AutoFix, fixPrompt, replyPrompt, toFix } from './state/comments'
import type { View } from './state/tree'
import { byUser, confirm, mention, type Mentions, NO_MENTIONS, onBranch, promote, toOpen, unconfirmed, WEIGHT } from './state/mentions'
import { childrenOf, fetchItems, fetchPullRequests, jiraSourceOf, NO_TRACKING, siteOf, type Tracking, workItemsOf } from './adapters/tracking'
import { trackedRoots } from './views/pane'
import { type Found, githubValues, type States } from './state/vendor-states'
import { isMuted } from './state/notifications'
import { loadSettings, readerOf, writeStates } from './state/states-file'
import { FIELDS, forgeReportSchema } from './forge-report-schema'
import { readDiff, readFiles, type RunGit, toggleStaged } from './adapters/git/worktree-diff'
import { changeAt, draftsOf, messageOf, reviewPrompt, withDraftedFiles } from './state/review'
import { REVIEW_PANE, reviewPane } from './views/review'
import { editorCommand } from './views/text'

const FORGE_COMMAND = /^\s*\/forge(:forge)?(\s|$)/u
const JIRA_TOOL = /^mcp__.+__.*jira/iu
const GIT_COMMAND = /^\s*(gh|git)\s/u
const TRACK_MS = 120_000
const TOOL = 'mcp__forge__forge_report'
const TRACK_TOOL = 'mcp__forge__forge_track'
const PANE_TOOL = 'mcp__forge__forge_pane'
const AUTO_FIX_TOOL = 'mcp__forge__forge_auto_fix'
const REVIEW_TOOL = 'mcp__forge__forge_review'
const OPEN_TOOL = 'mcp__forge__forge_open'
const trackNote = (keys: string[]) =>
  `forge saw ${keys.join(', ')} in this prompt. If this session works on any of them, call forge_track with those keys so forge-lens shows them. Leave out keys only named in passing or about another session's work.`

export const lens = atom({ plugin: 'forge', key: 'lens' } as const, EMPTY)
export const registries = atom({ plugin: 'forge', key: 'registries' } as const, NO_REGISTRIES)
export const signals = atom({ plugin: 'forge', key: 'signals' } as const, {} as Record<string, Signal>)
export const folds = atom({ plugin: 'forge', key: 'folds' } as const, {} as Record<string, boolean>)
export const mentions = atom({ plugin: 'forge', key: 'mentions' } as const, NO_MENTIONS)
export const tracking = atom({ plugin: 'forge', key: 'tracking' } as const, NO_TRACKING)
export const states = atom({ plugin: 'forge', key: 'states' } as const, {} as States)

export const autoFix = atom({ plugin: 'forge', key: 'autoFix' } as const, {} as AutoFix)

const fixNewComments = async ($: EngineInterface) => {
  for (const { pullRequest, comments } of toFix(await read($, autoFix), await read($, signals))) {
    await update($, autoFix, known => ({ ...known, [pullRequest]: [...(known[pullRequest] ?? []), ...comments] }))
    void $.prompt.submit({ text: fixPrompt(pullRequest, comments) }).catch(() =>
      update($, autoFix, known => (known[pullRequest] ? { ...known, [pullRequest]: known[pullRequest].filter(comment => !comments.includes(comment)) } : known)))
  }
}

const setAutoFix = async ($: EngineInterface, pullRequest: string, isOn: boolean) => {
  await update($, autoFix, known => {
    const { [pullRequest]: handled, ...others } = known
    return isOn ? { ...others, [pullRequest]: handled ?? [] } : others
  })
  $.ui.invalidate('ui.render')
}

const saveStates = async ($: EngineInterface, found: readonly Found[] = []) => {
  const after = await writeStates($, found)
  await update($, states, () => after)
}

export const review = atom({ plugin: 'forge', key: 'review' } as const, null as Review | null)
export const reviewWheel = atom({ plugin: 'forge', key: 'reviewWheel' } as const, 0)

const REVIEW_MS = 3_000
const PROMPT_MS = 1_500
const draftsKey = (worktree: string) => `review:${worktree}`

const gitOf = ($: EngineInterface): RunGit => (argv, init) => $.process.run(argv, init)

const readReview = async ($: EngineInterface, before: Review, path = before.path): Promise<Review> => {
  const run = gitOf($)
  const copy = `${await $.env.get('HOME')}/.forge/review-${crypto.randomUUID()}.index`
  try {
    const found = await readFiles(run, before.worktree, copy)
    const files = withDraftedFiles(found, [path, ...before.drafts.map(draft => draft.path)])
    const shown = path || files[0]?.path || ''
    const fileDiff = shown ? await readDiff(run, before.worktree, copy, found.find(file => file.path === shown)) : { diff: '', note: '' }
    return { ...before, files, path: shown, ...fileDiff }
  } finally {
    await $.process.run(['rm', '-f', copy]).catch(() => undefined)
  }
}

const showReview = async ($: EngineInterface, before: Review, after: Review) => {
  await update($, review, now => (now?.worktree === before.worktree && now.path === before.path ? { ...after, drafts: now.drafts } : now))
  $.ui.invalidate('ui.render')
}

const refreshReview = async ($: EngineInterface) => {
  const before = await read($, review)
  if (!before) return
  const after = await readReview($, before)
  if (JSON.stringify(after) !== JSON.stringify(before)) await showReview($, before, after)
}

let reviewTimer: { cancel: () => void } | undefined

const watchReview = ($: EngineInterface) => {
  reviewTimer?.cancel()
  const timer = $.clock.every(REVIEW_MS, () => {
    void (async () => {
      if ((await $.ui.panes()).some(({ id }) => id === REVIEW_PANE)) return refreshReview($)
      timer.cancel()
    })().catch(() => undefined)
  })
  reviewTimer = timer
}

const outcomes = new Map<string, 'asked' | 'accepted' | 'refused'>()
let settings: Settings = {}
let promptTimer: { cancel: () => void } | undefined

const WAITS_ON_YOU: readonly string[] = ['permission_prompt', 'elicitation_dialog']
const QUESTION_TOOL = 'AskUserQuestion'
let chat: Pick<ChatReport, 'state' | 'note'> = { state: 'idle' }
let reporting: Promise<unknown> = Promise.resolve()

const reportChat = ($: EngineInterface, report: Omit<ChatReport, 'session'>) => {
  chat = { state: report.state, note: report.note ?? '' }
  reporting = reporting.then(async () => storeOf($).chatPut({ session: await $.session.id(), ...report })).catch(() => undefined)
}

const deliverReviews = async ($: EngineInterface) => {
  const store = storeOf($)
  for (const { id, text } of await store.reviewPrompts(await $.session.id())) {
    if (!outcomes.has(id)) {
      outcomes.set(id, 'asked')
      void $.prompt.submit({ text }).then(answer => !('drop' in answer), () => false)
        .then(async isAccepted => { outcomes.set(id, isAccepted ? 'accepted' : 'refused'); await deliverReviews($) }).catch(() => undefined)
      continue
    }
    const outcome = outcomes.get(id)
    if (outcome === 'asked') continue
    await store.reviewPromptDone(id, outcome === 'accepted')
    outcomes.delete(id)
  }
}

const deliverPrompts = ($: EngineInterface) => {
  promptTimer ??= $.clock.every(PROMPT_MS, () => { void deliverReviews($).catch(() => undefined) })
}

const openWeb = async ($: EngineInterface, target: { worktree?: string; run?: string }) => {
  const { command } = await storeOf($).webLink({ session: await $.session.id(), ...target })
  const { exitCode } = await $.process.run(command)
  if (exitCode !== 0) throw new Error('the browser did not open')
  deliverPrompts($)
}

const openReview = async ($: EngineInterface, worktree: string, isTerminalAsked = false): Promise<'browser' | 'terminal'> => {
  if (!isTerminalAsked && await openWeb($, { worktree }).then(() => true, () => false)) return 'browser'
  await openReviewPane($, worktree)
  return 'terminal'
}

const openReviewPane = async ($: EngineInterface, worktree: string) => {
  const change = changeAt(await read($, registries), worktree)
  if (!change) throw new Error(`forge has no change in ${worktree}`)
  const drafts = draftsOf(await $.store.get(draftsKey(worktree)))
  const opened = await readReview($, { ...change, files: [], path: '', diff: '', note: '', drafts })
  await update($, review, () => opened)
  await $.ui.open({ id: REVIEW_PANE, title: 'Review' })
  watchReview($)
}

const keepDrafts = async ($: EngineInterface, worktree: string, change: (drafts: Draft[]) => Draft[]) => {
  const after = await update($, review, now => (now?.worktree === worktree ? { ...now, drafts: change(now.drafts) } : now))
  if (after?.worktree === worktree) await $.store.set(draftsKey(worktree), after.drafts)
  $.ui.invalidate('ui.render')
}

const stageShown = async ($: EngineInterface, shown: Review, path: string) => {
  const now = await readReview($, shown, path)
  const file = now.files.find(candidate => candidate.path === path)
  if (now.diff !== shown.diff || now.note !== shown.note || !file) {
    await showReview($, shown, now)
    $.ui.toast('The file changed since you looked. Read it again, then stage it.')
    return
  }
  await toggleStaged(gitOf($), shown.worktree, file)
  await refreshReview($)
}

let isSending = false

const sendReview = async ($: EngineInterface, shown: Review) => {
  if (isSending || shown.drafts.length === 0) return
  isSending = true
  try {
    const answer = await $.prompt.submit({ text: reviewPrompt(shown) })
    if ('drop' in answer) throw new Error(String(answer.drop))
    const sent = new Set(shown.drafts.map(draft => draft.id))
    await keepDrafts($, shown.worktree, drafts => drafts.filter(draft => !sent.has(draft.id)))
  } finally {
    isSending = false
  }
}

const actOnReview = async ($: EngineInterface, data: unknown) => {
  const shown = await read($, review)
  const message = shown && messageOf(data, shown)
  if (!shown || !message) return
  if (message.kind === 'open') return showReview($, shown, await readReview($, shown, message.path))
  if (message.kind === 'stage') return stageShown($, shown, message.path)
  if (message.kind === 'comment') {
    const { path, side, start, end, code, text } = message
    return keepDrafts($, shown.worktree, drafts => [...drafts, { id: crypto.randomUUID(), path, side, start, end, code, text }])
  }
  if (message.kind === 'discard') return keepDrafts($, shown.worktree, drafts => drafts.filter(draft => draft.id !== message.id))
  if (message.kind === 'send') return sendReview($, shown)
  const command = editorCommand(shown.worktree)
  if (command) await $.process.run(command, { env: { PATH: TOOL_PATH } })
}

const problemOf = (error: unknown) => (error instanceof Error ? error.message : String(error))

const CYCLE_MS = 15_000

const viewOf = (registries: Registries, state: LensState, known: States, jira: Tracking['items']): View | undefined => {
  const run = current(registries, state.ticket)
  return run && { ...run, remote: registries.remote, place: registries.place, facts: registries.files[run.key]?.facts, tests: registries.files[run.key]?.tests, states: known, jira }
}

const inLane = (registries: Registries) =>
  !!registries.branch && Object.values(registries.files).some(file => file.registry.lanes.some(lane => lane.branch === registries.branch))

let stopWatch: (() => void) | undefined
let refreshNow: (() => Promise<void>) | undefined

const isReport = (value: unknown): value is ForgeReport => {
  const report = value as Partial<ForgeReport> | null
  return !!report && typeof report.ticket === 'string' && typeof report.title === 'string' && typeof report.line === 'string'
    && typeof report.needsYou === 'boolean' && (KINDS as readonly string[]).includes(String(report.kind))
}

const openPane = ($: { ui: { open: (target: { id: string; title: string }) => Promise<unknown> } }) =>
  $.ui.open({ id: PANE, title: 'Forge' })

const serverSocket = async ($: EngineInterface) =>
  `${await $.env.get('FORGE_REGISTRY_DIR').catch(() => undefined) || `${await $.env.get('HOME').catch(() => '')}/.forge`}/forge.sock`

const storeOf = ($: EngineInterface) =>
  storeOver(async (tool, argumentList) => {
    const direct = await callServer((url, init) => $.http.fetch(url, init), await serverSocket($), tool, argumentList)
      .then(value => ({ value }), (error: unknown) => { if (error instanceof StoreRefusal) throw error; return undefined })
    return direct ? direct.value : callStore({ call: (server, toolName, toolArguments) => $.mcp.call(server, toolName, toolArguments) }, tool, argumentList)
  })

type FsEntry = { name: string; kind: string; mtimeMs: number }

const writtenSince = async ($: EngineInterface, location: string, since: number): Promise<string[]> => {
  const info = await $.fs.stat(location).catch(() => undefined) as { kind: string; mtimeMs: number } | undefined
  if (!info) return []
  if (info.kind !== 'dir') return info.mtimeMs >= since ? [location] : []
  const entries = await $.fs.list(location).catch(() => []) as FsEntry[]
  return entries.filter(entry => entry.kind !== 'dir' && entry.mtimeMs >= since).map(entry => `${location}/${entry.name}`)
}

const recordTests = async ($: EngineInterface, lane: { key: string; pr: string }, locations: string[], since: number, own: string | null, agent?: string) => {
  const ownFiles = own ? ((await $.fs.list(own).catch(() => [])) as FsEntry[]).map(entry => `${own}/${entry.name}`) : []
  const files = [...ownFiles, ...(await Promise.all(locations.map(location => writtenSince($, location, since)))).flat()]
  const reader = await readerOf($)
  const results = (await Promise.all(files.map(async file => parseResults(file, await $.fs.read(file).catch(() => ''), reader)))).flat()
  if (own) await $.process.run(['rm', '-rf', own]).catch(() => undefined)
  if (results.length > 0) await storeOf($).testsPut(lane.key, lane.pr, results, agent)
  await saveStates($)
}

const askedTickets = new Set<string>()

const track = async ($: EngineInterface) => {
  const { scores } = await read($, mentions)
  const before = await read($, tracking)
  const { ticket } = await read($, lens)
  const keys = [...new Set([...Object.keys(scores), ...(ticket ? [ticket] : [])])]
  const { files } = await read($, registries)
  const unread = Object.entries(files).flatMap(([run, file]) => unreadTickets(run, file.registry, before.items)).filter(key => !keys.includes(key) && !askedTickets.has(key))
  if (!before.source || keys.length + unread.length === 0) return
  const reader = await readerOf($)
  const found = await fetchItems((server, tool, input) => $.mcp.call(server, tool, input), before.source, [...keys, ...unread], reader)
  for (const key of unread) askedTickets.add(key)
  const items = { ...before.items, ...Object.fromEntries(found.map(item => [item.key, item])) }
  const linkedKeys = [...new Set([...keys, ...keys.flatMap(key => childrenOf(items, key).map(child => child.key))])]
  const pullRequests = await fetchPullRequests(argv => $.process.run(argv, { env: { PATH: TOOL_PATH } }), linkedKeys, reader)
  await update($, tracking, current => ({ ...current, items: { ...current.items, ...items }, pullRequests, readAt: Date.now() }))
  await storeOf($).jiraPut({ source: before.source, ...(before.site ? { site: before.site } : {}), items: found }).catch(() => undefined)
  await saveStates($)
  $.ui.invalidate('ui.render')
}

const noticed = async ($: EngineInterface, change: (before: Mentions) => Mentions) => {
  const before = await read($, mentions)
  const after = change(before)
  if (after === before) return
  const registriesItem = await read($, registries)
  const opening = inLane(registriesItem) ? undefined : toOpen(after)
  await update($, mentions, () => (opening ? promote(after, opening) : after))
  if (opening) {
    if (registriesItem.files[opening]) await update($, lens, state => (state.ticket === opening ? state : { ...EMPTY, ticket: opening }))
    await openPane($).catch(() => undefined)
  }
  if (Object.keys(after.scores).some(key => !(key in before.scores))) void track($).catch(() => undefined)
  $.ui.invalidate('ui.render')
}

let trackTimer: { cancel: () => void } | undefined

let watching = false
const watch = async ($: EngineInterface) => {
  if (watching) return
  watching = true
  const io: Io = {
    home: () => $.env.get('HOME'),
    cwd: () => $.session.cwd(),
    process: { run: argv => $.process.run(argv) },
    fs: { list: path => $.fs.list(path), stat: path => $.fs.stat(path), read: path => $.fs.read(path) },
    session: { repo: () => $.session.repo() },
  }
  const store = storeOf($)
  const load = async (previous: Registries): Promise<Registries> => {
    const found = { ...previous, ...await discover(io).catch(() => ({})) }
    return scanStore(store, found).catch(async (error: unknown) => {
      const storeError = error instanceof Error ? error.message : String(error)
      return { ...await scan(io, found).catch(() => NO_REGISTRIES), storeError }
    })
  }
  const keep = async (registriesItem: Registries) => {
    await update($, registries, () => registriesItem)
    await update($, signals, () => signalsOf(registriesItem))
  }
  const thisRegistries = await load(NO_REGISTRIES)
  await keep(thisRegistries)
  void githubValues(argv => $.process.run(argv, { env: { PATH: TOOL_PATH } })).then(found => saveStates($, found)).catch(() => undefined)
  if (thisRegistries.dirs?.length) {
    stopWatch?.()
    const timer = $.clock.every(POLL_MS, () => {
      void fixNewComments($).catch(() => undefined)
      void (async () => {
        const before = await read($, registries)
        const after = await load(before)
        if (!changed(before, after)) return
        await keep(after)
        if (!inLane(after) && !isMuted(settings.muted, 'terminal', 'progress')) {
          for (const { key, text } of transitions(before, after)) {
            await $.ui.notify(text, { title: `Forge · ${key}` }).catch(() => undefined)
          }
        }
        $.ui.invalidate('ui.render')
      })().catch(() => undefined)
    })
    refreshNow = async () => {
      await store.pollNow()
      await keep(await load(await read($, registries)))
      $.ui.invalidate('ui.render')
    }
    const seen = async () => {
      const current = await read($, registries)
      const { ticket } = await read($, lens)
      await store.sessionSeen({ id: await $.session.id(), cwd: await $.session.cwd(), ...(current.branch ? { branch: current.branch } : {}), ...(ticket ? { ticket } : {}) })
    }
    const ask = async () => {
      await seen().catch(() => undefined)
      reportChat($, chat)
      await deliverReviews($).catch(() => undefined)
      settings = await loadSettings($)
      for (const storeEvent of await store.eventsTake().catch(() => [])) {
        if (isMuted(settings.muted, 'terminal', storeEvent.kind)) continue
        await $.ui.notify(storeEvent.text, { title: `Forge · ${storeEvent.run}` }).catch(() => undefined)
      }
      const shared = await store.jiraGet().catch(() => undefined)
      if (shared && Object.keys(shared.items).length) {
        await update($, tracking, known => ({
          ...known, ...(!known.source && shared.source ? { source: shared.source } : {}), ...(!known.site && shared.site ? { site: shared.site } : {}),
          items: { ...known.items, ...shared.items },
        }))
        $.ui.invalidate('ui.render')
      }
    }
    void ask().catch(() => undefined)
    deliverPrompts($)
    const asking = $.clock.every(CYCLE_MS, () => { void ask().catch(() => undefined) })
    stopWatch = () => { timer.cancel(); asking.cancel() }
  }
}

const showPane = async ($: EngineInterface): Promise<string> => {
  if (!watching) await watch($).catch(() => { watching = false })
  else void refreshNow?.().catch(() => undefined)
  const opened = await openPane($)
  return (opened as { isPlaced?: boolean }).isPlaced === false ? 'The forge pane waits for room.' : 'Forge pane opened.'
}

export const register: Register = on => {
  on('session.start', async ($, event, next) => {
    await $.tool.register({
      name: 'forge_report',
      description: "Report forge's state to forge-lens. Only the /forge conductor calls it, never a lane runner: "
        + 'a `started` report at the start of each run, one report per lane on every rebuild, and one per change of phase, gate, finding or merge.',
      inputSchema: forgeReportSchema,
      isDeferred: false,
    })
    await $.tool.register({
      name: 'forge_track',
      description: 'Tell forge-lens which work items this session works on, by key, so its pane shows them. Call it once you know a ticket key named in the conversation is the work of this session; never for keys only named in passing.',
      inputSchema: { type: 'object', properties: { keys: { type: 'array', items: { type: 'string' }, description: 'Work item keys, e.g. PROJ-12' } }, required: ['keys'] },
      isDeferred: false,
    })
    await $.tool.register({
      name: 'forge_pane',
      description: 'Open the forge pane and read GitHub and TeamCity again. The pane opens by itself for this ticket, so call this only when the user asks to see or refresh it.',
      inputSchema: { type: 'object', properties: {} },
    })
    await $.tool.register({
      name: 'forge_auto_fix',
      description: 'Turn auto-fix on or off for one pull request in this session. While on, each open review comment is given to this session to fix, once. Only when the user asks for it.',
      inputSchema: { type: 'object', properties: { pullRequest: { type: 'string', description: 'The pull request URL' }, on: { type: 'boolean' } }, required: ['pullRequest', 'on'] },
    })
    await $.tool.register({
      name: 'forge_review',
      description: 'Open the diff of one built change in the browser, so the user reads it, comments and stages files there. Their comments arrive as a prompt. `inTerminal` opens it beside the chat instead.',
      inputSchema: { type: 'object', properties: { worktree: { type: 'string', description: "The worktree of the change, as the state file's lane gives it" }, inTerminal: { type: 'boolean' } }, required: ['worktree'] },
    })
    await $.tool.register({
      name: 'forge_open',
      description: 'Open the forge app in the browser: every run, the open chats, notifications and the settings. Call it when the user asks for the forge app, page, dashboard or settings.',
      inputSchema: { type: 'object', properties: { run: { type: 'string', description: 'The parent ticket to open at, when one is meant' } } },
    })
    await watch($)
    trackTimer?.cancel()
    trackTimer = await Promise.resolve().then(() => $.clock.every(TRACK_MS, () => {
      void (async () => {
        const registriesItem = await read($, registries)
        await noticed($, before => onBranch(before, registriesItem.branch))
        await track($)
      })().catch(() => undefined)
    })).catch(() => undefined)
    const thisRegistries = await read($, registries)
    await noticed($, before => onBranch(before, thisRegistries.branch)).catch(() => undefined)
    return next(event)
  })

  on('prompt.submit', async ($, event, next) => {
    const text = (event as { text?: string }).text ?? ''
    if (!byUser((event as { origin?: { kind: string } }).origin)) return next(event)
    if (FORGE_COMMAND.test(text)) await openPane($).catch(() => undefined)
    await noticed($, before => mention(before, text, WEIGHT.prompt)).catch(() => undefined)
    const key = namedRun(await read($, registries), text)
    if (key) await noticed($, before => confirm(before, [key])).catch(() => undefined)
    const unsure = unconfirmed(await read($, mentions), text)
    if (key) {
      const before = await read($, lens)
      if (before.ticket !== key) {
        await update($, lens, state => (state.ticket === key ? state : { ...EMPTY, ticket: key }))
        $.ui.invalidate('ui.render')
      }
    }
    const context = (event as { context?: readonly string[] }).context ?? []
    const answer = await next(unsure.length ? { ...event, context: [...context, trackNote(unsure)] } as never : event)
    if (!('drop' in answer) || !answer.drop) reportChat($, { state: 'working', message: { role: 'you', text } })
    return answer
  })

  on('tool.call', { tool: TRACK_TOOL }, async ($, event) => {
    const keys = ((event as unknown as { keys?: unknown }).keys as unknown[] | undefined ?? []).filter((key): key is string => typeof key === 'string')
    const known = keys.filter(key => keysIn(key).length === 1)
    if (!known.length) return { result: 'forge_track needs one or more ticket keys, e.g. PROJ-12.', isError: true }
    await noticed($, before => confirm(before, known))
    return { result: `forge-lens tracks ${known.join(', ')}.` }
  })

  on('tool.call', { tool: PANE_TOOL }, async $ => ({ result: await showPane($) }))

  on('tool.call', { tool: AUTO_FIX_TOOL }, async ($, event) => {
    const { pullRequest, on: isOn } = event as unknown as { pullRequest?: unknown; on?: unknown }
    if (typeof pullRequest !== 'string' || typeof isOn !== 'boolean') return { result: 'forge_auto_fix needs pullRequest, a URL, and on, true or false.', isError: true }
    if (isOn && !(await read($, signals))[pullRequest]) return { result: `forge follows no pull request at ${pullRequest}.`, isError: true }
    await setAutoFix($, pullRequest, isOn)
    return { result: `Auto-fix is ${isOn ? 'on' : 'off'} for ${pullRequest}.` }
  })

  on('tool.call', { tool: OPEN_TOOL }, async ($, event) => {
    const { run } = event as unknown as { run?: unknown }
    return openWeb($, typeof run === 'string' ? { run } : {}).then(
      () => ({ result: 'The forge app is open in the browser.' }),
      error => ({ result: `Forge could not open the browser: ${problemOf(error)}`, isError: true }))
  })

  on('tool.call', { tool: REVIEW_TOOL }, async ($, event) => {
    const { worktree, inTerminal } = event as unknown as { worktree?: unknown; inTerminal?: unknown }
    if (typeof worktree !== 'string') return { result: 'forge_review needs worktree, a path.', isError: true }
    return openReview($, worktree, inTerminal === true).then(
      place => ({ result: `The review is open in the ${place === 'browser' ? 'browser' : 'terminal pane'}. The user stages and comments there; their comments arrive as a prompt.` }),
      error => ({ result: `Forge could not open the review: ${problemOf(error)}`, isError: true }))
  })

  on('turn.start', ($, event, next) => {
    if (event.agentId === undefined) reportChat($, { state: 'working' })
    return next(event)
  })

  on('turn.complete', ($, event, next) => {
    if (event.agentId === undefined) {
      reportChat($, {
        state: 'idle', isDone: event.reason !== 'aborted', message: { role: 'claude', text: event.answer },
        ...(event.reason === 'answer' || event.reason === 'aborted' ? {} : { note: 'Claude stopped without an answer.' }),
      })
    }
    return next(event)
  })

  on('classic.Notification', ($, event, next) => {
    if (WAITS_ON_YOU.includes(event.notification_type) && chat.state === 'working') reportChat($, { state: 'waiting', note: event.message })
    return next(event)
  })

  on('tool.call', async ($, event, next) => {
    if (String(event.tool) === QUESTION_TOOL && chat.state === 'working') reportChat($, { state: 'waiting', note: 'Claude asks you a question.' })
    const result = await next(event)
    if (chat.state === 'waiting') reportChat($, { state: 'working' })
    return result
  })

  on('tool.call', { tool: 'Skill' }, async ($, event, next) => {
    const skill = (event as unknown as { skill?: string }).skill
    if (skill === 'forge' || skill === 'forge:forge') await openPane($).catch(() => undefined)
    return next(event)
  })

  on('tool.call', { tool: 'Bash' }, async ($, event, next) => {
    const call = event as unknown as { command?: string; tool_use_id?: string; agentId?: string }
    if (call.command && GIT_COMMAND.test(call.command)) await noticed($, before => mention(before, call.command!, WEIGHT.tool)).catch(() => undefined)
    const cwd = await $.session.cwd().catch(() => '')
    const lane = call.command ? laneAt(await read($, registries), cwd) : undefined
    const home = lane && await $.env.get('HOME').catch(() => undefined)
    if (!lane || !home || !call.command) return next(event)
    const folder = `${home}/.forge/tests/${call.tool_use_id ?? Date.now()}`
    const rewritten = withReporters(call.command, folder)
    const given = reportLocations(call.command, cwd, home)
    if (!rewritten && given.length === 0) return next(event)
    if (rewritten) await $.process.run(['mkdir', '-p', folder])
    const since = Date.now()
    const result = await next(rewritten ? { ...event, command: rewritten } as never : event)
    await recordTests($, lane, given, since, rewritten ? folder : null, call.agentId).catch(() => undefined)
    return result
  })

  on('tool.call', { tool: JIRA_TOOL }, async ($, event, next) => {
    const raw = event as unknown as Record<string, unknown>
    const input = Object.fromEntries(Object.entries(raw).filter(([field]) => !['tool', 'tool_use_id', 'agentId'].includes(field)))
    const source = jiraSourceOf(String(raw.tool), input)
    const result = await next(event)
    const answer = (result as { result?: unknown }).result
    const found = workItemsOf(answer, await readerOf($))
    const site = siteOf(answer)
    await update($, tracking, current => ({
      ...current, ...(source && !current.source ? { source } : {}), ...(site && !current.site ? { site } : {}),
      items: { ...current.items, ...Object.fromEntries(found.map(item => [item.key, item])) },
    })).catch(() => undefined)
    if (found.length || source || site) await storeOf($).jiraPut({ ...(source ? { source } : {}), ...(site ? { site } : {}), items: found }).catch(() => undefined)
    await saveStates($).catch(() => undefined)
    await noticed($, before => mention(before, JSON.stringify(input), WEIGHT.tool)).catch(() => undefined)
    return result
  })

  on('tool.call', { tool: TOOL }, async ($, event) => {
    const raw = event as unknown as Record<string, unknown>
    const done = complete(Object.fromEntries(FIELDS.filter(field => raw[field] !== undefined).map(field => [field, raw[field]])))
    if ('problems' in done) {
      return { result: `forge_report: the ${String(raw.template)} card's blanks are wrong: ${done.problems.join('; ')}. Send it again with them right.`, isError: true }
    }
    const input = done.report
    if (!isReport(input)) {
      return { result: 'forge_report needs a template and its fill, or ticket, kind, needsYou, title and line.', isError: true }
    }
    let before: LensState = EMPTY
    let taken = true
    const after = await update($, lens, state => {
      before = state
      taken = accepts(state, clean(input))
      return apply(state, input)
    })
    if (!taken) {
      return { result: `forge-lens shows ${before.ticket ?? 'no ticket'}; send the conductor's report for ${input.ticket} first. Carry on.` }
    }
    if (before.ticket !== after.ticket) await openPane($).catch(() => undefined)
    return { result: `Reported ${input.kind} for ${input.lane ?? input.ticket}.` }
  }).catch(() => ({ result: 'forge-lens could not store the report; carry on.', isError: true }))

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, event) => {
    if (!watching) void watch($).catch(() => { watching = false })
    const state = await read($, lens)
    const registriesItem = await read($, registries)
    return pane(state, { surface: event.surface, t: $.ui.resolve(event), columns: event.props.bodyColumns }, viewOf(registriesItem, state, await read($, states), (await read($, tracking)).items), {
      storeError: registriesItem.storeError,
      signals: await read($, signals),
      open: (command: string[]) => $.process.run(command, { env: { PATH: TOOL_PATH } }).catch(() => undefined),
      review: (worktree: string, editor: string[]) => {
        const opening = event.surface === 'terminal' ? openReview($, worktree) : openWeb($, { worktree }).catch(() => $.process.run(editor, { env: { PATH: TOOL_PATH } }))
        void opening.catch(error => $.ui.toast(`Forge could not open the review: ${problemOf(error)}`))
      },
      ...(settings.editor ? { editor: settings.editor } : {}),
      openApp: (run: string) => { void openWeb($, { run }).catch(error => $.ui.toast(`Forge could not open the browser: ${problemOf(error)}`)) },
      folds: await read($, folds),
      comments: {
        fix: (pullRequest: string, comment: string) => { void $.prompt.submit({ text: fixPrompt(pullRequest, [comment]) }).catch(() => undefined) },
        reply: (comment: string) => { void $.prompt.submit({ text: replyPrompt(comment) }).catch(() => undefined) },
        autoFix: async (pullRequest: string) => setAutoFix($, pullRequest, !(await read($, autoFix))[pullRequest]),
        autoFixed: Object.keys(await read($, autoFix)),
      },
      tracked: await (async () => {
        const { scores, main, confirmed } = await read($, mentions)
        const known = await read($, tracking)
        return { roots: trackedRoots(scores, main, known, confirmed ?? []), tracking: known, main }
      })(),
      toggle: async (key: string, open: boolean) => {
        await update($, folds, record => ({ ...record, [key]: !open }))
        $.ui.invalidate('ui.render')
      },
    })
  })

  on('ui.render', { component: 'Pane', requestId: REVIEW_PANE }, async ($, event) => {
    const shown = await read($, review)
    return reviewPane(shown, { surface: event.surface, t: $.ui.resolve(event), columns: event.props.bodyColumns }, event.props.scroll.bodyRows, await read($, reviewWheel))
  })

  on('ui.scroll', async ($, event, next) => {
    if (event.requestId !== REVIEW_PANE) return next(event)
    await update($, reviewWheel, wheel => wheel + event.by)
    $.ui.invalidate('ui.render')
    return {}
  })

  on('ui.message', async ($, event, next) => {
    if (event.requestId !== REVIEW_PANE) return next(event)
    await actOnReview($, event.data).catch(error => $.ui.toast(`Forge could not do that: ${problemOf(error)}`))
    return {}
  })

  on('ui.render', { component: 'ToolUse' }, async ($, event, next) => {
    const raw = event.props.input
    const done = raw && typeof raw === 'object' ? complete(raw as Record<string, unknown>) : null
    const input = done && 'report' in done ? done.report : null
    if (event.props.tool !== TOOL || event.props.isErrored || event.props.isInterrupted || !isReport(input)) return next(event)
    return card(clean(input), { surface: event.surface, t: $.ui.resolve(event) }, event.props.isExpanded === true)
  })

  on('ui.render', { component: 'ToolGroup' }, async ($, event, next) =>
    event.props.isExpanded || !event.props.calls.some(call => call.tool === TOOL && !call.isErrored)
      ? next(event)
      : next({ ...event, props: { ...event.props, isExpanded: true } }))

  on('ui.render', { component: 'ToolResult' }, async ($, event, next) => {
    if (event.props.tool !== TOOL || event.props.isErrored || event.props.isExpanded) return next(event)
    const { Box } = $.ui.resolve(event)
    return <Box />
  })
}
