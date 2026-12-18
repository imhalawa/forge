import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { ForgeReport, LensState, Registries } from '../types'
import { card } from './views/card'
import { pane, PANE } from './views/pane'
import {
  changed, current, discover, type Io, keysIn, laneAt, namedRun, NO_REGISTRIES, POLL_MS, scan, scanStore, signalsOf, transitions,
} from './state/registry'
import { accepts, apply, clean, EMPTY, KINDS } from './state/report'
import { complete } from './views/templates'
import type { Host, Pipelines } from './adapters/adapter'
import { github, TOOL_PATH } from './adapters/github/github'
import type { Signal } from './adapters/github/parse'
import { createPoller } from './adapters/poller'
import { callStore, storeOver } from './adapters/store'
import { teamcity } from './adapters/teamcity/teamcity'
import { parseResults, withReporters } from './adapters/tests/runner'
import type { View } from './state/tree'
import { byUser, confirm, mention, type Mentions, NO_MENTIONS, onBranch, promote, toOpen, unconfirmed, WEIGHT } from './state/mentions'
import { childrenOf, fetchItems, fetchPullRequests, jiraSourceOf, NO_TRACKING, siteOf, type Tracking, workItemsOf } from './adapters/tracking'
import { trackedRoots } from './views/pane'
import { type Found, githubValues, type States } from './state/vendor-states'
import { loadStates, noteUnmapped, readerOf, writeStates } from './state/states-file'
import { FIELDS, forgeReportSchema } from './forge-report-schema'

const FORGE_COMMAND = /^\s*\/forge(:forge)?(\s|$)/u
const JIRA_TOOL = /^mcp__.+__.*jira/iu
const GIT_COMMAND = /^\s*(gh|git)\s/u
const TRACK_MS = 120_000
const TOOL = 'mcp__forge__forge_report'
const TRACK_TOOL = 'mcp__forge__forge_track'
const trackNote = (keys: string[]) =>
  `forge saw ${keys.join(', ')} in this prompt. If this session works on any of them, call forge_track with those keys so forge-lens shows them. Leave out keys only named in passing or about another session's work.`
export const COMMAND = 'forge-pane'

export const lens = atom({ plugin: 'forge', key: 'lens' } as const, EMPTY)
export const registries = atom({ plugin: 'forge', key: 'registries' } as const, NO_REGISTRIES)
export const signals = atom({ plugin: 'forge', key: 'signals' } as const, {} as Record<string, Signal>)
export const folds = atom({ plugin: 'forge', key: 'folds' } as const, {} as Record<string, boolean>)
export const mentions = atom({ plugin: 'forge', key: 'mentions' } as const, NO_MENTIONS)
export const tracking = atom({ plugin: 'forge', key: 'tracking' } as const, NO_TRACKING)
export const states = atom({ plugin: 'forge', key: 'states' } as const, {} as States)

const saveStates = async ($: EngineInterface, found: readonly Found[] = []) => {
  const after = await writeStates($, found)
  await update($, states, () => after)
}

const CYCLE_MS = 15_000

const viewOf = (registries: Registries, state: LensState, known: States, jira: Tracking['items']): View | undefined => {
  const run = current(registries, state.ticket)
  return run && { ...run, remote: registries.remote, place: registries.place, facts: registries.files[run.key]?.facts, tests: registries.files[run.key]?.tests, states: known, jira }
}

const inLane = (registries: Registries) =>
  !!registries.branch && Object.values(registries.files).some(file => file.registry.lanes.some(lane => lane.branch === registries.branch))

let stopWatch: (() => void) | undefined
let refreshNow: (() => Promise<void>) | undefined
const LEASE_OWNER = `${Date.now()}-${Math.random().toString(36).slice(2)}`

const isReport = (value: unknown): value is ForgeReport => {
  const report = value as Partial<ForgeReport> | null
  return !!report && typeof report.ticket === 'string' && typeof report.title === 'string' && typeof report.line === 'string'
    && typeof report.needsYou === 'boolean' && (KINDS as readonly string[]).includes(String(report.kind))
}

const openPane = ($: { ui: { open: (target: { id: string; title: string }) => Promise<unknown> } }) =>
  $.ui.open({ id: PANE, title: 'Forge' })

const storeOf = ($: EngineInterface) =>
  storeOver((tool, argumentList) => callStore({ call: (server, toolName, toolArguments) => $.mcp.call(server, toolName, toolArguments) }, tool, argumentList))

const recordTests = async ($: EngineInterface, lane: { key: string; pr: string }, folder: string, agent?: string) => {
  const entries = await $.fs.list(folder).catch(() => []) as { name: string }[]
  const reader = await readerOf($)
  const results = (await Promise.all(entries.map(async entry =>
    parseResults(entry.name, await $.fs.read(`${folder}/${entry.name}`).catch(() => ''), reader)))).flat()
  await $.process.run(['rm', '-rf', folder]).catch(() => undefined)
  if (results.length > 0) await storeOf($).testsPut(lane.key, lane.pr, results, agent)
  await saveStates($)
}

const track = async ($: EngineInterface) => {
  const { scores } = await read($, mentions)
  const before = await read($, tracking)
  const { ticket } = await read($, lens)
  const keys = [...new Set([...Object.keys(scores), ...(ticket ? [ticket] : [])])]
  if (!before.source || keys.length === 0) return
  const reader = await readerOf($)
  const found = await fetchItems((server, tool, input) => $.mcp.call(server, tool, input), before.source, keys, reader)
  const items = { ...before.items, ...Object.fromEntries(found.map(item => [item.key, item])) }
  const linkedKeys = [...new Set([...keys, ...keys.flatMap(key => childrenOf(items, key).map(child => child.key))])]
  const pullRequests = await fetchPullRequests(argv => $.process.run(argv, { env: { PATH: TOOL_PATH } }), linkedKeys, reader)
  await update($, tracking, current => ({ ...current, items: { ...current.items, ...items }, pullRequests, readAt: Date.now() }))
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
      void (async () => {
        const before = await read($, registries)
        const after = await load(before)
        if (!changed(before, after)) return
        await keep(after)
        if (!inLane(after)) {
          for (const { key, text } of transitions(before, after)) {
            await $.ui.notify(text, { title: `Forge · ${key}` }).catch(() => undefined)
          }
        }
        $.ui.invalidate('ui.render')
      })().catch(() => undefined)
    })
    const host: Host = {
      run: (argv, options) => $.process.run(argv, options),
      fetch: (url, init) => $.http.fetch(url, init),
      token: async server => (server === 'teamcity.tooling.aws.cool.blue'
        ? await $.env.get('TEAMCITY_TOKEN_WORKLOADS').catch(() => undefined)
        : server === 'teamcity.coolblue.eu' ? await $.env.get('TEAMCITY_TOKEN_LEGACY').catch(() => undefined) : undefined) ?? undefined,
    }
    const pipelines = async (): Promise<Pipelines> => {
      const home = await $.env.get('HOME').catch(() => undefined)
      try { return JSON.parse(await $.fs.read(`${home}/.forge/config/pipelines.json`)) } catch { return {} }
    }
    const poller = createPoller({
      store, adapters: [github, teamcity], host, pipelines, states: () => loadStates($), unmapped: noteUnmapped, owner: LEASE_OWNER,
      now: () => Date.now(),
      notify: (text, key) => { void $.ui.notify(text, { title: `Forge · ${key}` }).catch(() => undefined) },
    })
    refreshNow = async () => {
      await poller.refresh()
      await keep(await load(await read($, registries)))
      $.ui.invalidate('ui.render')
    }
    const ask = async () => {
      const { reads } = await poller.cycle()
      await saveStates($).catch(() => undefined)
      if (reads > 0) {
        await keep(await load(await read($, registries)))
        $.ui.invalidate('ui.render')
      }
    }
    void ask().catch(() => undefined)
    const asking = $.clock.every(CYCLE_MS, () => { void ask().catch(() => undefined) })
    stopWatch = () => { timer.cancel(); asking.cancel() }
  }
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
    await $.command.register({ name: COMMAND, description: 'Open the forge-lens pane' })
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
    const unsure = unconfirmed(await read($, mentions), text)
    const key = namedRun(await read($, registries), text)
    if (key) {
      const before = await read($, lens)
      if (before.ticket !== key) {
        await update($, lens, state => (state.ticket === key ? state : { ...EMPTY, ticket: key }))
        $.ui.invalidate('ui.render')
      }
    }
    const context = (event as { context?: readonly string[] }).context ?? []
    return next(unsure.length ? { ...event, context: [...context, trackNote(unsure)] } as never : event)
  })

  on('tool.call', { tool: TRACK_TOOL }, async ($, event) => {
    const keys = ((event as unknown as { keys?: unknown }).keys as unknown[] | undefined ?? []).filter((key): key is string => typeof key === 'string')
    const known = keys.filter(key => keysIn(key).length === 1)
    if (!known.length) return { result: 'forge_track needs one or more ticket keys, e.g. PROJ-12.', isError: true }
    await noticed($, before => confirm(before, known))
    return { result: `forge-lens tracks ${known.join(', ')}.` }
  })

  on('command.run', { command: COMMAND }, async $ => {
    if (!watching) await watch($).catch(() => { watching = false })
    else await refreshNow?.().catch(() => undefined)
    const opened = await openPane($)
    return { text: (opened as { isPlaced?: boolean }).isPlaced === false ? 'The forge pane waits for room.' : 'Forge pane opened.' }
  })

  on('tool.call', { tool: 'Skill' }, async ($, event, next) => {
    const skill = (event as unknown as { skill?: string }).skill
    if (skill === 'forge' || skill === 'forge:forge') await openPane($).catch(() => undefined)
    return next(event)
  })

  on('tool.call', { tool: 'Bash' }, async ($, event, next) => {
    const call = event as unknown as { command?: string; tool_use_id?: string; agentId?: string }
    if (call.command && GIT_COMMAND.test(call.command)) await noticed($, before => mention(before, call.command!, WEIGHT.tool)).catch(() => undefined)
    const lane = call.command ? laneAt(await read($, registries), await $.session.cwd().catch(() => '')) : undefined
    const home = lane && await $.env.get('HOME').catch(() => undefined)
    const folder = `${home}/.forge/tests/${call.tool_use_id ?? Date.now()}`
    const command = lane && home && call.command ? withReporters(call.command, folder) : null
    if (!lane || !command) return next(event)
    await $.process.run(['mkdir', '-p', folder])
    const result = await next({ ...event, command } as never)
    await recordTests($, lane, folder, call.agentId).catch(() => undefined)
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
    return pane(state, { surface: event.surface, t: $.ui.resolve(event) }, viewOf(registriesItem, state, await read($, states), (await read($, tracking)).items), {
      storeError: registriesItem.storeError,
      signals: await read($, signals),
      open: (command: string[]) => $.process.run(command, { env: { PATH: TOOL_PATH } }).catch(() => undefined),
      refresh: () => refreshNow?.(),
      folds: await read($, folds),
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
