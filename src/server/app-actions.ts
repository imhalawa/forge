import type { Database } from 'bun:sqlite'

import type { AppChat, AppConfig, AppOverview, AppRun, AppTable, Fact, TestRuns } from '../../types'
import { isObject, isText, type JsonObject, type JsonValue, RegistryError } from '../scripts/json'
import type { Registry as StoredRegistry } from '../scripts/registry'
import { fixPrompt, pipelinePrompt, replyPrompt, tidyPrompt } from '../state/comments'
import { registryProblems } from '../scripts/schema'
import { presentationBreaks } from '../views/presentation'
import { NEEDS_YOU, parseRegistry, prsOf, signalsOf } from '../state/registry'
import { EMPTY } from '../state/report'
import { groupReviews, ticketTree } from '../views/nodes'
import { messagesOf, sessionsWithChats } from './chats'
import { readPipelines, readSettings, readStates, saveNotification, savePipeline, saveSettings, saveState } from './config-files'
import { TOOLS } from './mcp'
import { Refusal } from './refusal'
import { promptsFor, queueText } from './review-drafts'
import * as store from './store'

export type AppOptions = { config: string; hasToken?: (server: string) => Promise<boolean> }

const DEFAULT_EDITOR = 'vscode'
const ENDED: ReadonlySet<string> = new Set(['done', 'cancelled'])
const MOST_PROBLEMS = 10
const EVENTS_SHOWN = 200
const ROWS_SHOWN = 100
const MOST_CHARACTERS = 20_000
const WEB_TOOLS: readonly string[] = ['registry_apply', 'registry_schema']

export const RUN_CHANGED = 'This run changed since you opened it. Read it again, then save.'

const PROMPTS: Record<string, (run: string, link: string) => string> = {
  continue: run => `Continue ${run} with the forge:forge skill.`,
  fix: (_run, link) => fixPrompt(link.split('#')[0]!, [link]),
  reply: (_run, link) => replyPrompt(link),
  tidy: tidyPrompt,
  pipeline: (_run, link) => pipelinePrompt(link),
  autoFix: (_run, link) => `Turn auto-fix on for ${link} with forge_auto_fix.`,
}

const required = (body: JsonObject, name: string): string => {
  const value = body[name]
  if (!isText(value) || !value) throw new Refusal(`${name} is missing.`, 400)
  return value
}

const stampOf = (database: Database, key: string): number => {
  const row = database.query<{ at: number }, [string]>('select at from runs where key=?').get(key)
  if (!row) throw new Refusal(`Forge has no run ${key}.`, 404)
  return row.at
}

const readRun = (database: Database, config: string, key: string): AppRun => {
  const stamp = stampOf(database, key)
  const { registry: stored, facts, tests, refreshAt } = store.status(database, key)
  const registry = parseRegistry(JSON.stringify(stored))
  if (!registry) throw new Refusal(`The run ${key} could not be read.`, 500)
  const known = { registry, facts: facts as unknown as Record<string, Record<string, Fact>>, tests: tests as unknown as TestRuns }
  const jira = store.jiraGet(database).items as unknown as NonNullable<Parameters<typeof ticketTree>[1]['jira']>
  const view = { key, ...known, states: readStates(config), jira }
  const tree = ticketTree(EMPTY, view, readSettings(config).editor ?? DEFAULT_EDITOR, signalsOf({ files: { [key]: { path: key, mtimeMs: stamp, ...known } } }))
  return { key, stamp, tree: groupReviews(tree), breaks: [...presentationBreaks(view, tree), ...registryProblems(stored).slice(0, MOST_PROBLEMS).map(problem => `The stored run breaks its schema: ${problem}`)], registry: stored, sessions: sessionsWithChats(database).filter(session => session.ticket === key), refreshAt }
}

const readOverview = (database: Database, config: string): AppOverview => {
  const jira = store.jiraGet(database).items
  const sessions = sessionsWithChats(database)
  const rows = database.query<{ key: string; registry: string; at: number }, []>('select key, registry, at from runs order by at desc').all()
  return {
    runs: rows.flatMap(({ key, registry: text, at }) => {
      const registry = parseRegistry(text)
      if (!registry) return []
      const item = jira[key]
      const summary = isObject(item) && isText(item.summary) ? item.summary : registry.plan?.parent?.title ?? ''
      const { tree } = readRun(database, config, key)
      const states = prsOf(registry).flatMap(({ lane }) => (lane ? [lane.state] : []))
      return [{
        key, title: summary, at, isDone: ENDED.has(tree.icon), failed: tree.children.filter(row => row.icon === 'fail').length, states,
        needsYou: states.filter(state => NEEDS_YOU.has(state)).length,
        count: tree.count,
        reviews: registry.lanes.flatMap(lane => (lane.state === 'review' && lane.worktree ? [lane.worktree] : [])),
      }]
    }),
    sessions,
    events: database.query<AppOverview['events'][number], [number]>('select id, run, ts, kind, text from events order by id desc limit ?').all(EVENTS_SHOWN),
    muted: readSettings(config).muted,
  }
}

const saveRun = (database: Database, key: string, stamp: unknown, registry: unknown) => {
  if (!isObject(registry) || !Array.isArray(registry.lanes)) throw new Refusal('A run is a JSON object with its lanes.', 400)
  store.inTransaction(database, () => {
    if (stampOf(database, key) !== stamp) throw new Refusal(RUN_CHANGED, 409)
    store.checkRegistry(registry as StoredRegistry)
    store.saveRun(database, key, registry as StoredRegistry)
  })
}

const tableNames = (database: Database): string[] =>
  database.query<{ name: string }, []>("select name from sqlite_master where type='table' and name not like 'sqlite_%' order by name").all().map(({ name }) => name)

const readTable = (database: Database, body: JsonObject): AppTable => {
  const tables = tableNames(database).map(name => ({ name, count: database.query<{ count: number }, []>(`select count(*) as count from "${name}"`).get()!.count }))
  const name = isText(body.table) ? body.table : 'runs'
  if (!tables.some(table => table.name === name)) throw new Refusal(`Forge has no table ${name}.`, 404)
  const columns = database.query<{ name: string }, []>(`pragma table_info("${name}")`).all().map(column => column.name)
  const search = isText(body.search) ? body.search.trim() : ''
  const offset = Number.isInteger(body.offset) ? Math.max(0, body.offset as number) : 0
  const filter = search ? `where ${columns.map(column => `instr(lower("${column}"), lower(?)) > 0`).join(' or ')}` : ''
  const values = search ? columns.map(() => search) : []
  const { count } = database.query<{ count: number }, string[]>(`select count(*) as count from "${name}" ${filter}`).get(...values)!
  const rows = database.query<Record<string, string | number | null>, (string | number)[]>(`select * from "${name}" ${filter} order by rowid desc limit ? offset ?`).all(...values, ROWS_SHOWN, offset)
  return { tables, name, columns, rows, count, offset, pageSize: ROWS_SHOWN }
}

const askChat = (database: Database, config: string, body: JsonObject) => {
  const run = required(body, 'run')
  const kind = required(body, 'kind')
  const prompt = Object.hasOwn(PROMPTS, kind) ? PROMPTS[kind] : undefined
  if (!prompt) throw new Refusal(`Forge cannot ask ${kind}.`, 400)
  const live = store.liveSessions(database)
  const chat = live.find(session => session.ticket === run) ?? live.find(session => session.id === body.session)
  if (!chat) throw new Refusal(`No open Claude chat works on ${run}. Open one with /forge ${run}, then try again.`, 409)
  if (kind === 'tidy') return queueText(database, chat.id, prompt(run, readRun(database, config, run).breaks.join('\n')))
  const link = kind === 'continue' ? '' : required(body, 'link')
  if (link && !URL.canParse(link)) throw new Refusal('The link of the comment is not valid.', 400)
  queueText(database, chat.id, prompt(run, link))
}

const readChat = (database: Database, body: JsonObject): AppChat => {
  const chat = required(body, 'chat')
  const session = sessionsWithChats(database).find(({ id }) => id === chat)
  if (!session) throw new Refusal('This chat is closed.', 404)
  return { session, messages: messagesOf(database, chat), sending: promptsFor(database, chat) }
}

const sendMessage = (database: Database, body: JsonObject): AppChat => {
  const text = required(body, 'text').trim()
  if (!text) throw new Refusal('Write a message first.', 400)
  if (text.length > MOST_CHARACTERS) throw new Refusal(`A message has at most ${MOST_CHARACTERS} characters.`, 400)
  const { session } = readChat(database, body)
  if (!session.chat) throw new Refusal('This chat started with an older forge. Start it again to send messages from here.', 409)
  queueText(database, session.id, text)
  return readChat(database, body)
}

const readConfig = async (database: Database, { config, hasToken }: AppOptions): Promise<AppConfig> => {
  const { site } = store.jiraGet(database)
  return {
    folder: config, settings: { editor: DEFAULT_EDITOR, ...readSettings(config) }, states: readStates(config), pipelines: readPipelines(config), ...(site ? { jiraSite: site } : {}),
    servers: await Promise.all(Object.entries(readSettings(config).teamcityTokens ?? {}).map(async ([server, token]) => ({ server, token, isSet: await hasToken?.(server) ?? false }))),
  }
}

export const appActions = (database: Database, options: AppOptions) => {
  const { config } = options
  const actions: Record<string, (body: JsonObject) => unknown> = {
    overview: () => readOverview(database, config),
    run: body => readRun(database, config, required(body, 'run')),
    'save-run': body => { saveRun(database, required(body, 'run'), body.stamp, body.registry); return readRun(database, config, required(body, 'run')) },
    ask: body => { askChat(database, config, body); return {} },
    chat: body => readChat(database, body),
    'chat-send': body => sendMessage(database, body),
    table: body => readTable(database, body),
    config: () => readConfig(database, options),
    'save-pipeline': body => { savePipeline(config, body.repository, body.pipeline); return readConfig(database, options) },
    'save-state': body => { saveState(config, body.vendor, body.field, body.raw, body.meaning); return readConfig(database, options) },
    'save-settings': body => { saveSettings(config, body.editor); return readConfig(database, options) },
    'save-notification': body => {
      saveNotification(config, body.place, body.topic, body.isOn)
      return readConfig(database, options)
    },
    ...Object.fromEntries(WEB_TOOLS.map(name => [`store/${name}`, (body: JsonObject): JsonValue => TOOLS[name]!.run(database, body)])),
  }
  return {
    editor: () => readSettings(config).editor ?? DEFAULT_EDITOR,
    has: (action: string) => Object.hasOwn(actions, action),
    act: async (action: string, body: JsonObject): Promise<unknown> => {
      try {
        return await actions[action]!(body)
      } catch (error) {
        throw error instanceof RegistryError ? new Refusal(error.message, 400) : error
      }
    },
  }
}
