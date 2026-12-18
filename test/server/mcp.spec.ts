import type { Database } from 'bun:sqlite'
import { afterEach, beforeEach, expect, test } from 'bun:test'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import type { JsonObject } from '../../src/scripts/json'
import { handle, serve, start, TOOLS } from '../../src/server/mcp'
import { connect } from '../../src/server/store'

const URL = 'https://github.com/o/r/pull/1'

let directory: string
let database: Database

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'forge-mcp-'))
  database = connect(directory)
})

afterEach(() => database.close())

function call(tool: string, argumentList: JsonObject = {}): JsonObject {
  const reply = handle(database, { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: tool, arguments: argumentList } })
  return reply?.result as JsonObject
}

function data(tool: string, argumentList: JsonObject = {}): any {
  const result = call(tool, argumentList)
  expect(result.isError).toBeUndefined()
  return JSON.parse(((result.content as JsonObject[])[0] as JsonObject).text as string)
}

test('initialize names the server and offers tools', () => {
  const reply = handle(database, { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } })
  const result = reply?.result as JsonObject
  expect((result.serverInfo as JsonObject).name).toBe('forge')
  expect(result.capabilities).toHaveProperty('tools')
  expect(result.protocolVersion).toBe('2025-06-18')
})

test('a notification gets no reply', () => {
  expect(handle(database, { jsonrpc: '2.0', method: 'notifications/initialized' })).toBeNull()
})

test('every tool has a description and an object schema', () => {
  const reply = handle(database, { jsonrpc: '2.0', id: 2, method: 'tools/list' })
  const tools = (reply?.result as JsonObject).tools as JsonObject[]
  expect(tools.map((tool) => tool.name).sort()).toEqual(Object.keys(TOOLS).sort())
  for (const tool of tools) {
    expect(tool.description).toBeTruthy()
    expect((tool.inputSchema as JsonObject).type).toBe('object')
  }
})

test('registry tools edit and read a run', () => {
  data('registry_apply', { key: 'P-1', command: 'upsert', payload: { id: 'wt-1', pr: 'S1.1', subTask: 'P-2', branch: 'b', base: 'main', state: 'building' } })
  expect(data('registry_get', { key: 'P-1' }).lanes[0].state).toBe('building')
  expect(data('registry_apply', { key: 'P-1', command: 'slots' })).toBe(3)
})

test('runs lists every run with its registry', () => {
  data('registry_apply', { key: 'P-1', command: 'set-plan', payload: { prs: [] } })
  expect(data('runs').map((run: JsonObject) => run.key)).toEqual(['P-1'])
})

test('the run stamps tool lists keys without the registries', () => {
  data('registry_apply', { key: 'P-1', command: 'set-plan', payload: { prs: [] } })
  const [stamp] = data('run_stamps')
  expect(Object.keys(stamp).sort()).toEqual(['key', 'mtimeMs'])
})

test('facts, events, lease and refresh tools', () => {
  data('registry_apply', { key: 'P-1', command: 'upsert', payload: { id: 'wt-1', pr: 'S1.1', subTask: 'P-2', branch: 'b', base: 'main', state: 'merged', prUrl: URL } })
  const cell = (state: string): JsonObject => ({ tracks: [{ name: null, env: { production: { state } } }] })
  data('facts_put', { pr_url: URL, adapter: 'teamcity', facet: cell('running') })
  data('facts_put', { pr_url: URL, adapter: 'teamcity', facet: cell('done') })
  const [event] = data('events')
  expect(event.text).toContain('is live in production')
  data('events_seen', { ids: [event.id] })
  expect(data('events')).toEqual([])
  expect(data('lease', { name: 'poll', owner: 'a', ttl: 60 }).held).toBe(true)
  expect(data('lease', { name: 'poll', owner: 'b', ttl: 60 }).held).toBe(false)
  data('refresh', { key: 'P-1' })
  expect(data('status', { key: 'P-1' }).refreshAt).not.toBeNull()
  expect(data('status', { key: 'P-1' }).live).toEqual(['P-2'])
})

test('a refused command is a tool error, not a crash', () => {
  const result = call('registry_apply', { key: 'P-1', command: 'patch', arg: 'nope', payload: {} })
  expect(result.isError).toBe(true)
  expect(((result.content as JsonObject[])[0] as JsonObject).text).toContain('unknown lane')
})

test('an unknown tool and an unknown method are errors', () => {
  expect(call('nope').isError).toBe(true)
  const reply = handle(database, { jsonrpc: '2.0', id: 3, method: 'nope' })
  expect((reply?.error as JsonObject).code).toBe(-32601)
})

test('the loop answers one line per request', async () => {
  const written: string[] = []
  const lines = [
    JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }), 'not json', JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' }),
  ]
  await serve(database, lines, (text) => written.push(text))
  const replies = written.join('').split('\n').filter(Boolean).map((line) => JSON.parse(line))
  expect(replies.map((reply) => reply.id)).toEqual([1, null, 2])
  expect(replies[1].error.code).toBe(-32700)
})

test('a json registry in the folder is imported on start', () => {
  writeFileSync(join(directory, 'P-7.json'), JSON.stringify({ parent: 'P-7', maxLanes: 4, lanes: [] }))
  start(database, directory)
  expect(data('runs').map((run: JsonObject) => run.key)).toEqual(['P-7'])
})
