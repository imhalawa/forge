import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { ForgeReport, LensState, Registries } from '../types'
import { card } from './views/card'
import { pane, PANE } from './views/pane'
import {
  changed, current, discover, type Io, namedRun, NO_REGISTRIES, POLL_MS, relevant, scan, scanStore, signalsOf, transitions,
} from './state/registry'
import { accepts, apply, clean, EMPTY, KINDS, STATES } from './state/report'
import { complete, TEMPLATES } from './views/templates'
import type { Host, Pipelines } from './adapters/adapter'
import { github, TOOL_PATH } from './adapters/github/github'
import type { Signal } from './adapters/github/parse'
import { createPoller } from './adapters/poller'
import { callStore, storeOver } from './adapters/store'
import { teamcity } from './adapters/teamcity/teamcity'
import type { View } from './state/tree'

const TOOL = 'mcp__forge__forge_report'
export const COMMAND = 'forge-pane'

const FIELDS = ['ticket', 'lane', 'kind', 'needsYou', 'ask', 'title', 'line', 'facts', 'sections',
  'evidence', 'choices', 'state', 'pr', 'step', 'session', 'template', 'fill'] as const

const labelled = (a: string, b: string) => ({
  type: 'object',
  properties: { [a]: { type: 'string' }, [b]: { type: 'string' } },
  required: [a, b],
})

export const forgeReportSchema = {
  type: 'object',
  properties: {
    ticket: { type: 'string', description: 'The parent ticket\'s key, the one /forge works on, e.g. "PROJ-123"; never a sub-task\'s key' },
    lane: {
      type: 'string',
      description: 'Exactly "<lane id> · <PR>" from the lane registry, e.g. "wt-2 · S1·2"; absent for the conductor and for planning',
    },
    kind: { type: 'string', enum: KINDS },
    needsYou: { type: 'boolean' },
    ask: { type: 'string', description: 'When needsYou: the one line for the band and the Now box, e.g. "Merge PR #41"' },
    title: { type: 'string', description: 'One line; on the conductor\'s `started` report, the parent ticket\'s summary' },
    line: { type: 'string', description: 'One sentence' },
    facts: {
      type: 'array',
      description: 'Pairs of label and value: branch, base, PR, why first',
      items: { type: 'array', items: { type: 'string' }, minItems: 2, maxItems: 2 },
    },
    sections: {
      type: 'array',
      items: {
        type: 'object',
        properties: { label: { type: 'string' }, items: { type: 'array', items: { type: 'string' }, maxItems: 3 } },
        required: ['label', 'items'],
      },
    },
    evidence: { type: 'array', description: 'file:line, query and result, diff, log', items: labelled('label', 'text') },
    choices: { type: 'array', description: 'What happens on each answer', items: labelled('label', 'then') },
    state: { type: 'string', enum: STATES },
    pr: {
      type: 'object',
      properties: {
        number: { type: 'number' },
        base: { type: 'string' },
        checks: { type: 'array', description: '[passed, total]', items: { type: 'number' }, minItems: 2, maxItems: 2 },
        approvals: { type: 'number' },
        fixed: { type: 'number' },
      },
      required: ['number', 'base'],
    },
    step: {
      type: 'string',
      description: 'The current step, e.g. "criterion 2 of 3"; on a planning report, exactly "Problem", "Approach" or "Sub-tasks"',
    },
    session: { type: 'string', description: "the lane runner's session or agent id" },
    template: {
      type: 'string', enum: TEMPLATES,
      description: 'The card template (skills/forge/templates.md). With it, send its blanks as `fill`, and leave out kind, needsYou, state, title and line: the card writes them.',
    },
    fill: { type: 'object', description: "The template's blanks, as templates.md lists them" },
  },
  required: ['ticket'],
}

export const lens = atom({ plugin: 'forge', key: 'lens' } as const, EMPTY)
export const registries = atom({ plugin: 'forge', key: 'registries' } as const, NO_REGISTRIES)
export const signals = atom({ plugin: 'forge', key: 'signals' } as const, {} as Record<string, Signal>)
// Which pane rows the person opened or folded, by row key; a row not in it keeps its default.
export const folds = atom({ plugin: 'forge', key: 'folds' } as const, {} as Record<string, boolean>)

// The poller reads each PR on its own schedule; this is how often it checks what is due.
const CYCLE_MS = 15_000

// The registry the views draw, with the remote its PR links need.
const viewOf = (regs: Registries, state: LensState): View | undefined => {
  const c = current(regs, state.ticket)
  return c && { ...c, remote: regs.remote, place: regs.place, facts: regs.files[c.key]?.facts }
}

// A lane's own worktree: the session working there is not told about the run it is part of.
const inLane = (regs: Registries) =>
  !!regs.branch && Object.values(regs.files).some(f => f.registry.lanes.some(l => l.branch === regs.branch))

let stopWatch: (() => void) | undefined
// The pane's refresh control: read every state file and every PR again, now. Set once the session starts.
let refreshNow: (() => Promise<void>) | undefined

const isReport = (value: unknown): value is ForgeReport => {
  const r = value as Partial<ForgeReport> | null
  return !!r && typeof r.ticket === 'string' && typeof r.title === 'string' && typeof r.line === 'string'
    && typeof r.needsYou === 'boolean' && (KINDS as readonly string[]).includes(String(r.kind))
}

const openPane = ($: { ui: { open: (p: { id: string; title: string }) => Promise<unknown> } }) =>
  $.ui.open({ id: PANE, title: 'Forge' })

// Reads the state files and keeps them read: once when the session starts, and again whenever the pane is drawn or
// opened with nothing watching (a plugin reload starts no session, so it would leave the pane on an old copy).
let watching = false
const watch = async ($: any, interactive = true) => {
  if (watching) return
  watching = true
    // The host calls the registry reader needs, each spelled at its call site.
  const io: Io = {
    home: () => $.env.get('HOME'),
    cwd: () => $.session.cwd(),
    process: { run: argv => $.process.run(argv) },
    fs: { list: path => $.fs.list(path), stat: path => $.fs.stat(path), read: path => $.fs.read(path) },
    session: { repo: () => $.session.repo() },
  }
  // The forge store holds the runs and what the adapters read. When it is not running, the state files are read as before.
  const store = storeOver((tool, args) => callStore({ call: (server, t, a) => $.mcp.call(server, t, a) }, tool, args))
  const load = async (prev: Registries): Promise<Registries> => {
    const found = { ...prev, ...await discover(io).catch(() => ({})) }
    return scanStore(store, found).catch(async (error: unknown) => {
      const storeError = error instanceof Error ? error.message : String(error)
      return { ...await scan(io, found).catch(() => NO_REGISTRIES), storeError }
    })
  }
  const keep = async (regs: Registries) => {
    await update($, registries, () => regs)
    await update($, signals, () => signalsOf(regs))
  }
  const regs = await load(NO_REGISTRIES)
  await keep(regs)
  // A run in flight where this session works: show its tree, once, as the session opens.
  if (interactive && relevant(regs).length > 0 && !inLane(regs)) await openPane($).catch(() => undefined)
  // The registry moves without the conductor: a lane at review, a stop, a merge, a fact an adapter read. Read it again on a timer.
  if (regs.dirs?.length) {
    stopWatch?.()
    const timer = $.clock.every(POLL_MS, () => {
      void (async () => {
        const before = await read($, registries)
        const after = await load(before)
        if (!changed(before, after)) return
        await keep(after)
        if (!inLane(after)) {
          // A toast cannot carry a button, so only the OS notification: it brings the person back to the chat.
          for (const { key, text } of transitions(before, after)) {
            await $.ui.notify(text, { title: `Forge · ${key}` }).catch(() => undefined)
          }
        }
        $.ui.invalidate('ui.render')
      })().catch(() => undefined)
    })
    // What GitHub and TeamCity say about each PR: read by the adapters, on their own schedules, and kept in the store.
    const host: Host = {
      run: (argv, opts) => $.process.run(argv, opts),
      fetch: (url, init) => $.http.fetch(url, init),
      // Each variable is spelled where it is read: the engine lists them.
      token: async server => (server === 'teamcity.tooling.aws.cool.blue'
        ? await $.env.get('TEAMCITY_TOKEN_WORKLOADS').catch(() => undefined)
        : server === 'teamcity.coolblue.eu' ? await $.env.get('TEAMCITY_TOKEN_LEGACY').catch(() => undefined) : undefined) ?? undefined,
    }
    const pipelines = async (): Promise<Pipelines> => {
      const home = await $.env.get('HOME').catch(() => undefined)
      try { return JSON.parse(await $.fs.read(`${home}/.forge/config/pipelines.json`)) } catch { return {} }
    }
    const poller = createPoller({
      store, adapters: [github, teamcity], host, pipelines, owner: Math.random().toString(36).slice(2),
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
  on('session.start', async ($, e, next) => {
    await $.tool.register({
      name: 'forge_report',
      description: "Report forge's state to forge-lens. Only the /forge conductor calls it, never a lane runner: "
        + 'a `started` report at the start of each run, one report per lane on every rebuild, and one per change of phase, gate, finding or merge.',
      inputSchema: forgeReportSchema,
      isDeferred: false,
    })
    await $.command.register({ name: COMMAND, description: 'Open the forge-lens pane' })
    await watch($, e.isInteractive !== false)
    return next(e)
  })

  // The session's ticket, from what the person types: `/forge PROJ-123`, or a message that names one run. The pane
  // follows it at once, before any report, so it never shows another ticket's run.
  on('prompt.submit', async ($, e, next) => {
    const text = (e as { text?: string }).text ?? ''
    // The /forge command always shows the pane: opening one already open changes nothing.
    if (/^\s*\/forge(:forge)?(\s|$)/u.test(text)) await openPane($).catch(() => undefined)
    const key = namedRun(await read($, registries), text)
    if (key) {
      const before = await read($, lens)
      if (before.ticket !== key) {
        await update($, lens, state => (state.ticket === key ? state : { ...EMPTY, ticket: key }))
        $.ui.invalidate('ui.render')
      }
    }
    return next(e)
  })

  // The person's own open: placed at any width.
  on('command.run', { command: COMMAND }, async $ => {
    if (!watching) await watch($, false).catch(() => { watching = false })
    else await refreshNow?.().catch(() => undefined)
    const opened = await openPane($)
    return { text: (opened as { isPlaced?: boolean }).isPlaced === false ? 'The forge pane waits for room.' : 'Forge pane opened.' }
  })

  // The model starting forge itself, through the Skill tool, shows the pane as the /forge command does.
  on('tool.call', { tool: 'Skill' }, async ($, e, next) => {
    const skill = (e as unknown as { skill?: string }).skill
    if (skill === 'forge' || skill === 'forge:forge') await openPane($).catch(() => undefined)
    return next(e)
  })

  on('tool.call', { tool: TOOL }, async ($, e) => {
    const raw = e as unknown as Record<string, unknown>
    const done = complete(Object.fromEntries(FIELDS.filter(k => raw[k] !== undefined).map(k => [k, raw[k]])))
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
    // A new ticket is a fresh view: open the pane for it.
    if (before.ticket !== after.ticket) await openPane($).catch(() => undefined)
    return { result: `Reported ${input.kind} for ${input.lane ?? input.ticket}.` }
  }).catch(() => ({ result: 'forge-lens could not store the report; carry on.', isError: true }))

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    if (!watching) void watch($, false).catch(() => { watching = false })
    const state = await read($, lens)
    const regs = await read($, registries)
    return pane(state, { surface: e.surface, t: $.ui.resolve(e) }, viewOf(regs, state), {
      storeError: regs.storeError,
      signals: await read($, signals),
      // The review action: the editor's URL through the system opener.
      open: (command: string[]) => $.process.run(command, { env: { PATH: TOOL_PATH } }).catch(() => undefined),
      refresh: () => refreshNow?.(),
      folds: await read($, folds),
      toggle: async (key: string, open: boolean) => {
        await update($, folds, f => ({ ...f, [key]: !open }))
        $.ui.invalidate('ui.render')
      },
    })
  })

  // A forge_report row draws as its card; any other row, or a broken or cut report, is the engine's.
  on('ui.render', { component: 'ToolUse' }, async ($, e, next) => {
    const raw = e.props.input
    const done = raw && typeof raw === 'object' ? complete(raw as Record<string, unknown>) : null
    const input = done && 'report' in done ? done.report : null
    if (e.props.tool !== TOOL || e.props.isErrored || e.props.isInterrupted || !isReport(input)) return next(e)
    return card(clean(input), { surface: e.surface, t: $.ui.resolve(e) }, e.props.isExpanded === true)
  })

  // The card says it all: a report's "Reported ..." line under it is left out; an error still shows.
  on('ui.render', { component: 'ToolResult' }, async ($, e, next) => {
    if (e.props.tool !== TOOL || e.props.isErrored || e.props.isExpanded) return next(e)
    const { Box } = $.ui.resolve(e)
    return <Box />
  })
}
