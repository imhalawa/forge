import { afterAll, beforeAll, expect, test } from 'bun:test'
import { join } from 'node:path'

import { Core } from '../src/core'
import { serve } from '../src/server'
import type { WebProcess } from '../src/web-process'
import { CLIENT, DEFINITIONS, makeFolder, makePlugin, waitForPlugins } from './fixtures'

const NOTES = `
plugin
  .offer('read-note', () => ({ text: 'one' }))
  .offer('write-note', () => ({ writes: 1 }))
  .start()
`
const ONLY_FROM_PAGE = DEFINITIONS.map(one => (one.name === 'write-note' ? { ...one, pageOnly: true } : one))
const PAGE_KEY = 'page-key'

const folder = makeFolder()
const socket = join(folder, 'core.sock')
let core: Core
let server: ReturnType<typeof serve>

beforeAll(async () => {
  core = new Core(folder, socket)
  core.web = { pageKey: PAGE_KEY, stop: async () => undefined } as unknown as WebProcess
  server = serve(core, socket)
  core.plugins.addFolder(makePlugin(folder, 'notes', NOTES, { definitions: ONLY_FROM_PAGE }))
  core.plugins.startInstalled()
  await waitForPlugins(core)
})

afterAll(async () => {
  await server.stop(true)
  await core.stop()
})

const write = (extra: Record<string, unknown> = {}) =>
  ({ name: 'write-note', address: 'notes:one', input: { text: 'x' }, commandId: crypto.randomUUID(), ...extra })

const overSocket = async (params: Record<string, unknown>) => {
  const body = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'request', params })
  const reply = await fetch('http://forge/rpc', { unix: socket, method: 'POST', body })
  return (await reply.json()) as { result?: unknown; error?: { data?: { code?: string }; message: string } }
}

test('a page-only command is refused to another client, even one that calls itself the web', async () => {
  await expect(core.call(CLIENT, 'request', write())).rejects.toMatchObject({ code: 'refused' })
  expect((await overSocket(write({ client: 'web' }))).error?.message).toContain('web page')
  expect((await overSocket(write({ client: 'web', pageKey: 'guess' }))).error?.message).toContain('web page')
  expect((await overSocket(write({ client: 'web', isPage: true }))).error?.message).toContain('web page')
})

test('a page-only command is refused to a plugin', async () => {
  const plugin = { id: 'notes', isClient: false }
  await expect(core.call(plugin, 'request', write())).rejects.toMatchObject({ code: 'refused' })
})

test('a page-only command runs for the web page', async () => {
  expect((await overSocket(write({ client: 'web', pageKey: PAGE_KEY }))).result).toEqual({ writes: 1 })
})
