import type { Database } from 'bun:sqlite'

import { isObject, isText, isTruthy, RegistryError, type JsonObject, type JsonValue } from '../scripts/json'
import * as store from './store'
import { importJson } from './store-import'
import { REGISTRY_SCHEMA } from '../scripts/schema'

export type Tool = { description: string; inputSchema: JsonObject; run: (database: Database, argumentList: JsonObject) => JsonValue }
type Reply = JsonObject

const DEFAULT_PROTOCOL_VERSION = '2025-06-18'
const OBJECT_SCHEMA: JsonObject = { type: 'object' }
const NOT_FOUND = -32601
const PARSE_ERROR = -32700
const INVALID_REQUEST = -32600

function schema(properties: Record<string, JsonValue> = {}): JsonObject {
  return {
    type: 'object',
    properties: Object.fromEntries(Object.entries(properties).map(([name, kind]) => [name, isText(kind) ? { type: kind } : kind])),
  }
}

function required(argumentList: JsonObject, name: string): JsonValue {
  const value = argumentList[name]
  if (value === undefined) throw new RegistryError(name)
  return value
}

function requiredText(argumentList: JsonObject, name: string): string {
  const value = required(argumentList, name)
  if (!isText(value)) throw new RegistryError(`${name} must be a string`)
  return value
}

function optionalText(argumentList: JsonObject, name: string): string | null {
  const value = argumentList[name]
  return isText(value) ? value : null
}

function optionalObject(argumentList: JsonObject, name: string): JsonObject | null {
  const value = argumentList[name]
  return isObject(value) ? value : null
}

function requiredNumber(argumentList: JsonObject, name: string): number {
  const value = required(argumentList, name)
  if (typeof value !== 'number') throw new RegistryError(`${name} must be a number`)
  return value
}

export const TOOLS: Readonly<Record<string, Tool>> = {
  registry_get: {
    description: "A run's registry: plan, lanes, deploy, verify, cleanup, gaps. Deploy states come from what the adapters read.",
    inputSchema: schema({ key: 'string' }),
    run: (database, argumentList) => store.show(database, requiredText(argumentList, 'key')),
  },
  registry_schema: {
    description: 'The JSON Schema every run registry write must match: the fields, the fixed values and the title rules. A write that breaks it is refused with the fields named.',
    inputSchema: schema(),
    run: () => REGISTRY_SCHEMA as unknown as JsonValue,
  },
  registry_apply: {
    description: 'One registry command on a run, in a transaction: upsert, patch, set-plan, fill, merge, row, slots, restack. '
      + '`arg` is the lane id, row id, record name or merged lane; `payload` is the JSON object.',
    inputSchema: schema({ key: 'string', command: 'string', arg: 'string', payload: OBJECT_SCHEMA }),
    run: (database, argumentList) => store.apply(
      database, requiredText(argumentList, 'key'), requiredText(argumentList, 'command'), optionalText(argumentList, 'arg'), optionalObject(argumentList, 'payload'),
    ),
  },
  run_stamps: {
    description: 'Every run\'s key and change stamp. Read each run with `status`; `runs` is too large for one answer.',
    inputSchema: schema(),
    run: (database) => store.runStamps(database),
  },
  runs: {
    description: 'Every run with its registry, facts and live sub-tasks, and a change stamp. Large: past a few runs the engine refuses the answer.',
    inputSchema: schema(),
    run: (database) => store.runs(database) as unknown as JsonValue,
  },
  status: {
    description: 'One run: registry, the sub-tasks live in the last environment, adapter facts per PR, and the last refresh request.',
    inputSchema: schema({ key: 'string' }),
    run: (database, argumentList) => store.status(database, requiredText(argumentList, 'key')),
  },
  facts_put: {
    description: 'Store what an adapter read for one PR URL. A deploy fact from `teamcity` updates the PR\'s deploys and may raise an event. '
      + 'A failed read has no facet and says why.',
    inputSchema: schema({ pr_url: 'string', adapter: 'string', facet: OBJECT_SCHEMA, ok: 'boolean', why: 'string', link: 'string' }),
    run: (database, argumentList) => store.factsPut(database, requiredText(argumentList, 'pr_url'), requiredText(argumentList, 'adapter'), optionalObject(argumentList, 'facet'), {
      ok: argumentList.ok === undefined ? true : isTruthy(argumentList.ok), why: optionalText(argumentList, 'why'), link: optionalText(argumentList, 'link'),
    }),
  },
  tests_put: {
    description: "Store a test run's outcomes for one plan row of a run. Each result is {name, outcome: passed|failed|skipped}; `agent` is the subagent that ran it.",
    inputSchema: schema({ key: 'string', pr: 'string', results: { type: 'array', items: OBJECT_SCHEMA }, agent: 'string' }),
    run: (database, argumentList) => {
      const results = required(argumentList, 'results')
      if (!Array.isArray(results)) throw new RegistryError('results must be a list')
      return store.testsPut(database, requiredText(argumentList, 'key'), requiredText(argumentList, 'pr'),
        results.filter(isObject).map((result) => ({ name: String(result.name), outcome: String(result.outcome) })), optionalText(argumentList, 'agent'))
    },
  },
  events: {
    description: 'Events not yet seen: what to tell the person once.',
    inputSchema: schema({ since: 'integer' }),
    run: (database, argumentList) => store.events(database, typeof argumentList.since === 'number' ? argumentList.since : 0),
  },
  events_seen: {
    description: 'Mark events as seen.',
    inputSchema: schema({ ids: { type: 'array', items: { type: 'integer' } } }),
    run: (database, argumentList) => {
      const ids = required(argumentList, 'ids')
      if (!Array.isArray(ids)) throw new RegistryError('ids must be a list')
      return store.eventsSeen(database, ids.filter((id): id is number => typeof id === 'number'))
    },
  },
  lease: {
    description: 'Take or renew a named lease for `ttl` seconds; only one owner holds it at a time. Used so one session polls. An owner named `<load time in ms>-<id>` takes it from an owner loaded earlier, and `take` takes it at once.',
    inputSchema: schema({ name: 'string', owner: 'string', ttl: 'number', take: 'boolean' }),
    run: (database, argumentList) => store.lease(database, requiredText(argumentList, 'name'), requiredText(argumentList, 'owner'), requiredNumber(argumentList, 'ttl'), undefined, isTruthy(argumentList.take)),
  },
  events_take: {
    description: 'Every event not yet seen, marked seen in the same step, so each reaches one session.',
    inputSchema: schema(),
    run: database => store.eventsTake(database),
  },
  session_seen: {
    description: 'Say this Claude session is alive, with its folder, branch and the ticket it works on. Answers every live session.',
    inputSchema: schema({ id: 'string', cwd: 'string', branch: 'string', ticket: 'string' }),
    run: (database, argumentList) => store.sessionSeen(database, {
      id: requiredText(argumentList, 'id'), cwd: requiredText(argumentList, 'cwd'),
      branch: optionalText(argumentList, 'branch') ?? null, ticket: optionalText(argumentList, 'ticket') ?? null,
    }),
  },
  sessions: {
    description: 'Every Claude session seen in the last two minutes.',
    inputSchema: schema(),
    run: database => store.liveSessions(database),
  },
  jira_put: {
    description: 'Share Jira work items a session read, and where Jira is, with every session.',
    inputSchema: schema({ source: OBJECT_SCHEMA, site: 'string', items: { type: 'array' } }),
    run: (database, argumentList) => store.jiraPut(database, {
      ...(argumentList.source !== undefined ? { source: argumentList.source } : {}),
      ...(isText(argumentList.site) ? { site: argumentList.site } : {}),
      items: Array.isArray(argumentList.items) ? argumentList.items : [],
    }),
  },
  jira_get: {
    description: 'Every Jira work item any session shared, and where Jira is.',
    inputSchema: schema(),
    run: database => store.jiraGet(database),
  },
  refresh: {
    description: "Ask the poller to read this run's PRs now.",
    inputSchema: schema({ key: 'string' }),
    run: (database, argumentList) => store.refresh(database, requiredText(argumentList, 'key')),
  },
}

function failure(id: JsonValue, code: number, message: string): Reply {
  return { jsonrpc: '2.0', id, error: { code, message } }
}

export function textResult(text: string, isError = false): JsonObject {
  return isError ? { content: [{ type: 'text', text }], isError: true } : { content: [{ type: 'text', text }] }
}

function callTool(database: Database, params: JsonObject): JsonObject {
  const name = params.name
  if (!isText(name) || !Object.hasOwn(TOOLS, name)) return textResult(`unknown tool ${name}`, true)
  try {
    const value = TOOLS[name]?.run(database, isObject(params.arguments) ? params.arguments : {})
    return textResult(JSON.stringify(value ?? null))
  } catch (error) {
    return textResult(error instanceof Error ? error.message : String(error), true)
  }
}

export function handle(database: Database, message: JsonObject): Reply | null {
  const { method, id } = message
  if (id === undefined || id === null) return null
  const params = isObject(message.params) ? message.params : {}
  if (method === 'initialize') {
    const version = isTruthy(params.protocolVersion) ? params.protocolVersion : DEFAULT_PROTOCOL_VERSION
    return {
      jsonrpc: '2.0', id,
      result: { protocolVersion: version ?? DEFAULT_PROTOCOL_VERSION, capabilities: { tools: {} }, serverInfo: { name: 'forge', version: '1' } },
    }
  }
  if (method === 'tools/list') {
    const tools = Object.entries(TOOLS).map(([name, tool]) => ({ name, description: tool.description, inputSchema: tool.inputSchema }))
    return { jsonrpc: '2.0', id, result: { tools } }
  }
  if (method === 'tools/call') return { jsonrpc: '2.0', id, result: callTool(database, params) }
  if (method === 'ping') return { jsonrpc: '2.0', id, result: {} }
  return failure(id, NOT_FOUND, `no method ${method}`)
}

function replyTo(database: Database, line: string): Reply | null {
  let message: unknown
  try {
    message = JSON.parse(line)
  } catch {
    return failure(null, PARSE_ERROR, 'parse error')
  }
  return isObject(message) ? handle(database, message) : failure(null, INVALID_REQUEST, 'invalid request')
}

export async function serve(database: Database, lines: AsyncIterable<string> | Iterable<string>, write: (text: string) => void): Promise<void> {
  for await (const line of lines) {
    if (line.trim() === '') continue
    const reply = replyTo(database, line)
    if (reply) write(`${JSON.stringify(reply)}\n`)
  }
}

export function start(database: Database, directory: string): void {
  importJson(database, directory)
  store.tidyRuns(database)
}
