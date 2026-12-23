import { afterAll, expect, test } from 'bun:test'
import { existsSync, mkdtempSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { Problem } from '@imhalawa/forge-sdk'
import { startServer } from '../src/adapters/web-server'

const dataFolder = mkdtempSync(join(tmpdir(), 'forge-web-test-'))
const calls: string[] = []
const SLOW = 'merge-change'
const SLOW_MILLISECONDS = 12_000
let zipPath = ''

const server = startServer({
  port: 0,
  dataFolder,
  pageFolder: dataFolder,
  call: async (method, parameters) => {
    calls.push(method)
    if (parameters.name === SLOW) await Bun.sleep(SLOW_MILLISECONDS)
    if (method.startsWith('plugins.')) zipPath = String(parameters.path)
    if (method === 'links') throw new Problem('refused', 'No.', { fix: 'Ask later.' })
    return 'done'
  },
})
afterAll(() => server.stop())

const post = (path: string, body: string, headers: Record<string, string> = {}) =>
  fetch(`${server.url}${path}`, { method: 'POST', body, headers: { 'x-forge-key': server.key, ...headers } })

const callOf = (method: string) => JSON.stringify({ method, params: {} })

test('keeps the key for the user only', () => {
  expect(statSync(join(dataFolder, 'key')).mode & 0o777).toBe(0o600)
})

test('refuses a wrong key, another origin and another host', async () => {
  const wrongKey = await post('/api/call', callOf('request'), { 'x-forge-key': 'guess' })
  const otherOrigin = await post('/api/call', callOf('request'), { origin: 'https://example.com' })
  const otherHost = await post('/api/call', callOf('request'), { host: 'example.com' })

  expect([wrongKey.status, otherOrigin.status, otherHost.status]).toEqual([403, 403, 404])
  expect(calls).toEqual([])
})

test('calls only what the page may call', async () => {
  const allowed = await post('/api/call', callOf('request'))
  const refused = await post('/api/call', callOf('plugins.install'))

  expect(await allowed.json()).toEqual({ value: 'done' })
  expect(refused.status).toBe(400)
  expect(calls).toEqual(['request'])
})

test('gives a problem back with its fix', async () => {
  const response = await post('/api/call', callOf('links'))

  expect(await response.json()).toEqual({ problem: { code: 'refused', message: 'No.', fix: 'Ask later.' } })
})

test.each([
  ['/api/plugins/inspect', 'plugins.inspect'],
  ['/api/plugins', 'plugins.install'],
])('%s hands an uploaded zip to %s and deletes it', async (path, method) => {
  const response = await post(path, 'zip bytes')

  expect(response.status).toBe(200)
  expect(calls.at(-1)).toBe(method)
  expect(zipPath).toEndWith('plugin.zip')
  expect(existsSync(zipPath)).toBe(false)
})

test('a slow command keeps its connection', async () => {
  const slow = await post('/api/call', JSON.stringify({ method: 'request', params: { name: SLOW } }))
  expect(await slow.json()).toEqual({ value: 'done' })
}, SLOW_MILLISECONDS * 2)
