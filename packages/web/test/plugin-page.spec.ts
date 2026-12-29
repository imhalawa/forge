import { afterAll, expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { request } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { startServer } from '../src/adapters/web-server'

const folder = mkdtempSync(join(tmpdir(), 'web-plugin-'))
mkdirSync(join(folder, 'page', 'sub'), { recursive: true })
for (const name of ['widget.js', 'widget.css', 'chunk-ab12.js', 'sub/a.js', 'notes.txt']) {
  writeFileSync(join(folder, 'page', name), 'x')
}
writeFileSync(join(folder, 'manifest.json'), '{}')

const call = async (_: string, params: object) =>
  (params as { plugin?: string }).plugin === 'widget' ? { folder, version: '1.0.0' } : null
const server = startServer({ port: 0, dataFolder: folder, pageFolder: folder, call })
afterAll(() => server.stop())

const get = (path: string) => fetch(`${server.url}${path}`)

test.each([
  ['widget.js', 'text/javascript'], ['widget.css', 'text/css'], ['chunk-ab12.js', 'text/javascript'],
])('serves %s of a running plugin without a key', async (file, type) => {
  const answer = await get(`/plugins/widget/1.0.0/${file}`)
  expect(answer.status).toBe(200)
  expect(answer.headers.get('content-type')).toStartWith(type)
  expect(answer.headers.get('x-content-type-options')).toBe('nosniff')
  expect(answer.headers.get('content-security-policy')).toContain("script-src 'self'")
})

test.each([
  'widget/2.0.0/widget.js', 'other/1.0.0/widget.js', 'widget/1.0.0/..%2fmanifest.json',
  'widget/1.0.0/%2e%2e/manifest.json', 'widget/1.0.0/sub/a.js', 'widget/1.0.0/notes.txt',
])('does not serve %s', async path => {
  expect((await get(`/plugins/${path}`)).status).toBe(404)
})

test('answers nothing to another host', async () => {
  const status = await new Promise(resolve => {
    const headers = { host: 'evil.example' }
    request(`${server.url}/plugins/widget/1.0.0/widget.js`, { headers }, answer => resolve(answer.statusCode)).end()
  })
  expect(status).toBe(404)
})

test('keeps the plugin folder from the page', async () => {
  const body = JSON.stringify({ method: 'plugins.page', params: { plugin: 'widget' } })
  const headers = { 'x-forge-key': server.key }
  const answer = await fetch(`${server.url}/api/call`, { method: 'POST', headers, body })
  expect(await answer.text()).toContain('refused')
})
