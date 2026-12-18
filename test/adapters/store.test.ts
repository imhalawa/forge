import { expect, test } from 'claude-code/testing'

import { callStore, type Call, storeOver } from '../../src/adapters/store'

type Raw = { content: { type: string; text: string }[]; isError: boolean }
const ok = (value: unknown): Raw => ({ content: [{ type: 'text', text: JSON.stringify(value) }], isError: false })

test('a tool result is its first text block, read as JSON', async () => {
  const mcp = { call: async () => ok({ held: true }) }
  expect(await callStore(mcp, 'lease', { name: 'poll' })).toEqual({ held: true })
})

test('a result with no value reads as null', async () => {
  const mcp = { call: async () => ({ content: [], isError: false }) }
  expect(await callStore(mcp, 'refresh')).toBeNull()
})

test('a tool error throws its text', async () => {
  const mcp = { call: async () => ({ content: [{ type: 'text', text: 'unknown lane wt-9' }], isError: true }) }
  await expect(callStore(mcp, 'registry_apply')).rejects.toThrow('unknown lane wt-9')
})

test('the plugin server is tried by its listed name, then by its plain one', async () => {
  const seen: string[] = []
  const mcp = { call: async (server: string) => { seen.push(server); if (server === 'plugin:forge:forge') throw new Error('no such server'); return ok(1) } }
  expect(await callStore(mcp, 'runs')).toBe(1)
  expect(await callStore(mcp, 'runs')).toBe(1)
  expect(seen).toEqual(['plugin:forge:forge', 'forge', 'forge'])
})

test('a server that answers with plain error text, not JSON, is skipped for the next name', async () => {
  const text = (track: string): Raw => ({ content: [{ type: 'text', text: track }], isError: false })
  const mcp = { call: async (server: string) => (server === 'forge' ? text('Error: no MCP server named forge') : ok([1])) }
  expect(await callStore(mcp, 'runs')).toEqual([1])
})

test('when no server answers JSON, the error carries what the last one said', async () => {
  const mcp = { call: async () => ({ content: [{ type: 'text', text: 'Error: server not connected' }], isError: false }) }
  await expect(callStore(mcp, 'runs')).rejects.toThrow('Error: server not connected')
})

test('a store that answers nowhere throws', async () => {
  const mcp = { call: async () => { throw new Error('down') } }
  await expect(callStore(mcp, 'runs')).rejects.toThrow('down')
})

test('runs are read as a list of stamps, then each run by its status, so no one answer is large', async () => {
  const calls: string[] = []
  const call: Call = async (tool, argumentList) => {
    calls.push(tool === 'status' ? `status ${(argumentList as { key: string }).key}` : tool)
    return tool === 'run_stamps' ? [{ key: 'A-1', mtimeMs: 5 }, { key: 'B-2', mtimeMs: 7 }]
      : { registry: { lanes: [] }, live: ['s'], facts: { u: {} }, refreshAt: 9 }
  }
  expect(await storeOver(call).runs()).toEqual([
    { key: 'A-1', mtimeMs: 5, registry: { lanes: [] }, live: ['s'], facts: { u: {} }, refreshAt: 9 },
    { key: 'B-2', mtimeMs: 7, registry: { lanes: [] }, live: ['s'], facts: { u: {} }, refreshAt: 9 },
  ])
  expect(calls).toEqual(['run_stamps', 'status A-1', 'status B-2'])
})

test('the store client maps each method to its tool and arguments', async () => {
  const calls: [string, unknown][] = []
  const call: Call = async (tool, argumentList) => { calls.push([tool, argumentList]); return [] }
  const store = storeOver(call)
  await store.runs()
  await store.factsPut('u', 'github', { a: 1 })
  await store.factsPut('u', 'github', null, 'unreachable')
  await store.factsPut('u', 'teamcity', null, 'notoken', 'https://tc/profile.html?item=accessTokens')
  await store.events()
  await store.eventsSeen([1, 2])
  await store.lease('poll', 'me', 90)
  await store.refresh('PROJ-1')
  await store.testsPut('PROJ-1', 'S1·1', [{ name: 'A.retries', outcome: 'passed' }], 'agent-7')
  await store.testsPut('PROJ-1', 'S1·1', [])
  expect(calls).toEqual([
    ['run_stamps', undefined],
    ['facts_put', { pr_url: 'u', adapter: 'github', facet: { a: 1 }, ok: true }],
    ['facts_put', { pr_url: 'u', adapter: 'github', ok: false, why: 'unreachable' }],
    ['facts_put', { pr_url: 'u', adapter: 'teamcity', ok: false, why: 'notoken', link: 'https://tc/profile.html?item=accessTokens' }],
    ['events', undefined],
    ['events_seen', { ids: [1, 2] }],
    ['lease', { name: 'poll', owner: 'me', ttl: 90 }],
    ['refresh', { key: 'PROJ-1' }],
    ['tests_put', { key: 'PROJ-1', pr: 'S1·1', results: [{ name: 'A.retries', outcome: 'passed' }], agent: 'agent-7' }],
    ['tests_put', { key: 'PROJ-1', pr: 'S1·1', results: [] }],
  ])
})
