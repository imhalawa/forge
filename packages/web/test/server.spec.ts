import { afterAll, expect, test } from 'bun:test'
import { existsSync, mkdtempSync, statSync, writeFileSync } from 'node:fs'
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
    if (method.startsWith('plugins.') || method === 'themes.install') zipPath = String(parameters.path)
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

test('keeps the key of an existing data folder', () => {
  const dataFolder = mkdtempSync(join(tmpdir(), 'web-data-'))
  const options = { port: 0, dataFolder, pageFolder: dataFolder, call: async () => undefined }
  const first = startServer(options)
  first.stop()
  const second = startServer(options)
  expect(second.key).toBe(first.key)
  second.stop()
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
  const themeRefused = await post('/api/call', callOf('themes.install'))

  expect(await allowed.json()).toEqual({ value: 'done' })
  expect(refused.status).toBe(400)
  expect(themeRefused.status).toBe(400)
  expect(calls).toEqual(['request'])
})

test('gives a problem back with its fix', async () => {
  const response = await post('/api/call', callOf('links'))

  expect(await response.json()).toEqual({ problem: { code: 'refused', message: 'No.', fix: 'Ask later.' } })
})

test.each([
  ['/api/plugins/inspect', 'plugins.inspect'],
  ['/api/plugins', 'plugins.install'],
  ['/api/themes', 'themes.install'],
])('%s hands an uploaded zip to %s and deletes it', async (path, method) => {
  const response = await post(path, 'zip bytes')

  expect(response.status).toBe(200)
  expect(calls.at(-1)).toBe(method)
  expect(zipPath).toEndWith('upload.zip')
  expect(existsSync(zipPath)).toBe(false)
})

test('a slow command keeps its connection', async () => {
  const slow = await post('/api/call', JSON.stringify({ method: 'request', params: { name: SLOW } }))
  expect(await slow.json()).toEqual({ value: 'done' })
}, SLOW_MILLISECONDS * 2)

test('serves the built chunks compressed, and nothing else from the folder', async () => {
  writeFileSync(join(dataFolder, 'chunk-a1b2c3d4.js'), 'export const widget = 1\n'.repeat(100))
  const chunk = await fetch(`${server.url}/chunk-a1b2c3d4.js`, { headers: { 'accept-encoding': 'gzip' } })

  expect(chunk.status).toBe(200)
  expect(chunk.headers.get('content-type')).toStartWith('text/javascript')
  expect(chunk.headers.get('content-encoding')).toBe('gzip')
  expect(await chunk.text()).toContain('widget')
  expect((await fetch(`${server.url}/key`)).status).toBe(404)
  expect((await fetch(`${server.url}/chunk-..%2Fkey.js`)).status).toBe(404)
})

test('a page file that did not change is not sent again', async () => {
  writeFileSync(join(dataFolder, 'app.js'), 'export const widget = 2\n')
  const first = await fetch(`${server.url}/app.js`)
  const tag = first.headers.get('etag')!
  const again = await fetch(`${server.url}/app.js`, { headers: { 'if-none-match': tag } })

  expect(first.headers.get('cache-control')).toBe('no-cache')
  expect(again.status).toBe(304)
})
