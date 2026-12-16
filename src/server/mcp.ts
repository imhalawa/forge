import type { Database } from 'bun:sqlite'

import { isObject, isText, isTruthy, RegistryError, type JsonObject, type JsonValue } from '../scripts/json'
import * as store from './store'

export type Tool = { description: string; inputSchema: JsonObject; run: (database: Database, args: JsonObject) => JsonValue }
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

function required(args: JsonObject, name: string): JsonValue {
  const value = args[name]
  if (value === undefined) throw new RegistryError(name)
  return value
}

function requiredText(args: JsonObject, name: string): string {
  const value = required(args, name)
  if (!isText(value)) throw new RegistryError(`${name} must be a string`)
  return value
}

function optionalText(args: JsonObject, name: string): string | null {
  const value = args[name]
  return isText(value) ? value : null
}

function optionalObject(args: JsonObject, name: string): JsonObject | null {
  const value = args[name]
  return isObject(value) ? value : null
}

function requiredNumber(args: JsonObject, name: string): number {
  const value = required(args, name)
  if (typeof value !== 'number') throw new RegistryError(`${name} must be a number`)
  return value
}

export const TOOLS: Readonly<Record<string, Tool>> = {
  registry_get: {
    description: "A run's registry: plan, lanes, deploy, verify, cleanup, gaps. Deploy states come from what the adapters read.",
    inputSchema: schema({ key: 'string' }),
    run: (database, args) => store.show(database, requiredText(args, 'key')),
  },
  registry_apply: {
    description: 'One registry command on a run, in a transaction: upsert, patch, set-plan, fill, merge, row, slots, restack. '
      + '`arg` is the lane id, row id, record name or merged lane; `payload` is the JSON object.',
    inputSchema: schema({ key: 'string', command: 'string', arg: 'string', payload: OBJECT_SCHEMA }),
    run: (database, args) => store.apply(
      database, requiredText(args, 'key'), requiredText(args, 'command'), optionalText(args, 'arg'), optionalObject(args, 'payload'),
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
    run: (database, args) => store.status(database, requiredText(args, 'key')),
  },
  facts_put: {
    description: 'Store what an adapter read for one PR URL. A deploy fact from `teamcity` updates the PR\'s deploys and may raise an event. '
      + 'A failed read has no facet and says why.',
    inputSchema: schema({ pr_url: 'string', adapter: 'string', facet: OBJECT_SCHEMA, ok: 'boolean', why: 'string', link: 'string' }),
    run: (database, args) => store.factsPut(database, requiredText(args, 'pr_url'), requiredText(args, 'adapter'), optionalObject(args, 'facet'), {
      ok: args.ok === undefined ? true : isTruthy(args.ok), why: optionalText(args, 'why'), link: optionalText(args, 'link'),
    }),
  },
  tests_put: {
    description: "Store a test run's outcomes for one plan row of a run. Each result is {name, outcome: passed|failed|skipped}; `agent` is the subagent that ran it.",
    inputSchema: schema({ key: 'string', pr: 'string', results: { type: 'array', items: OBJECT_SCHEMA }, agent: 'string' }),
    run: (database, args) => {
      const results = required(args, 'results')
      if (!Array.isArray(results)) throw new RegistryError('results must be a list')
      return store.testsPut(database, requiredText(args, 'key'), requiredText(args, 'pr'),
        results.filter(isObject).map((result) => ({ name: String(result.name), outcome: String(result.outcome) })), optionalText(args, 'agent'))
    },
  },
  events: {
    description: 'Events not yet seen: what to tell the person once.',
    inputSchema: schema({ since: 'integer' }),
    run: (database, args) => store.events(database, typeof args.since === 'number' ? args.since : 0),
  },
  events_seen: {
    description: 'Mark events as seen.',
    inputSchema: schema({ ids: { type: 'array', items: { type: 'integer' } } }),
    run: (database, args) => {
      const ids = required(args, 'ids')
      if (!Array.isArray(ids)) throw new RegistryError('ids must be a list')
      return store.eventsSeen(database, ids.filter((id): id is number => typeof id === 'number'))
    },
  },
  lease: {
    description: 'Take or renew a named lease for `ttl` seconds; only one owner holds it at a time. Used so one session polls.',
    inputSchema: schema({ name: 'string', owner: 'string', ttl: 'number' }),
    run: (database, args) => store.lease(database, requiredText(args, 'name'), requiredText(args, 'owner'), requiredNumber(args, 'ttl')),
  },
  refresh: {
    description: "Ask the poller to read this run's PRs now.",
    inputSchema: schema({ key: 'string' }),
    run: (database, args) => store.refresh(database, requiredText(args, 'key')),
  },
}

function failure(id: JsonValue, code: number, message: string): Reply {
  return { jsonrpc: '2.0', id, error: { code, message } }
}

function textResult(text: string, isError = false): JsonObject {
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
  store.importJson(database, directory)
}
