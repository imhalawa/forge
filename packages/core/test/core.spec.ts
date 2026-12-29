import { afterAll, beforeAll, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import type { StoredDocument } from '@imhalawa/forge-sdk/core-types'
import { Core } from '../src/core'
import { CLIENT, makeFolder, makePlugin, waitForPlugins, waitUntil } from './fixtures'

const NOTES = `
let writes = 0
plugin
  .offer('read-note', async ({ address, input }) => {
    if (address === 'notes:slow') await Bun.sleep(3000)
    if (address === 'notes:bad') return { text: 5 }
    if (address === 'notes:gone') return undefined
    if (address === 'notes:crash') process.exit(3)
    return { text: address, extra: 'dropped' }
  })
  .offer('write-note', async ({ address, input, core }) => {
    if (input.text === 'slow') await Bun.sleep(3000)
    writes += 1
    await core.commit({
      writes: [{ collection: 'notes', key: address, value: { text: input.text, writes } }],
      links: [{ from: address, name: 'note.next', to: 'other:1' }],
      events: [{ name: 'note-updated', address }],
    })
    return { writes }
  })
  .start()
`
const LISTENER = `
plugin
  .offer('read-note', ({ address, settings }) => ({ text: String(settings.token ?? 'none') }))
  .offer('write-note', () => ({ writes: 99 }))
  .on('note-updated', async (event, { core }) => { await core.put('heard', event.address, event.id) })
  .start()
`
const TOKEN_SETTINGS = {
  type: 'object',
  properties: {
    token: { title: 'Token', description: 'A test token.', secret: true, default: { env: 'FORGE_TEST_TOKEN' } },
  },
}

const OTHER_MANIFEST = { settings: TOKEN_SETTINGS, answersForOthers: { 'read-note': ['books'], 'write-note': ['all'] } }

const folder = makeFolder()
let core: Core

const ask = (parameters: Record<string, unknown>) => core.call(CLIENT, 'request', parameters)
const codeOf = (work: Promise<unknown>) => work.then(() => 'fine', problem => problem.code)

beforeAll(async () => {
  process.env.FORGE_TEST_TOKEN = 'secret-word'
  core = new Core(folder, join(folder, 'core.sock'))
  core.plugins.addFolder(makePlugin(folder, 'notes', NOTES))
  core.plugins.addFolder(makePlugin(folder, 'other', LISTENER, OTHER_MANIFEST))
  core.plugins.startInstalled()
  await waitForPlugins(core)
})

afterAll(() => core.stop())

test('an address finds its own plugin, and unknown fields are dropped', async () => {
  const answer = await ask({ name: 'read-note', address: 'notes:one' })
  expect(answer).toEqual({ text: 'notes:one' })
})

test('many addresses are answered in order, each with its own problem', async () => {
  const addresses = ['notes:gone', 'other:1', 'nobody:1', 'notes:bad', 'notes:one']
  const answers = (await ask({ name: 'read-note', addresses })) as { problem?: { code: string } }[]
  const codes = answers.map(({ problem }) => problem?.code)
  expect(codes).toEqual(['no-answer', undefined, 'no-answer', 'invalid-answer', undefined])
})

test('a plugin can answer for the addresses of another plugin', async () => {
  expect(await ask({ name: 'read-note', address: 'books:1' })).toEqual({ text: 'secret-word' })
})

test('without an address the user has to choose between two plugins', async () => {
  expect(await codeOf(ask({ name: 'read-note' }))).toBe('choose-provider')
})

test('a named plugin runs its command, only where it answers', async () => {
  const run = (provider: string, address: string) =>
    ask({ name: 'write-note', provider, address, input: { text: 'hi' }, commandId: `${provider} ${address}` })

  expect(await run('other', 'notes:b')).toEqual({ writes: 99 })
  expect(await codeOf(run('notes', 'other:1'))).toBe('no-answer')
})

test('a slow answer times out', async () => {
  expect(await codeOf(ask({ name: 'read-note', address: 'notes:slow' }))).toBe('timeout')
})

test('the same command is done once, and its commit reaches the listener', async () => {
  const command = { name: 'write-note', address: 'notes:a', input: { text: 'hello' }, commandId: 'first' }
  const [once, twice] = [await ask(command), await ask(command)]
  expect(once).toEqual(twice)

  const changed = { ...command, input: { text: 'different' } }
  expect(await codeOf(ask(changed))).toBe('invalid-input')

  const links = await core.call(CLIENT, 'links', { from: 'notes:a' })
  expect(links).toMatchObject([{ name: 'note.next', to: 'other:1', by: 'notes' }])
  await waitUntil(() => core.store.documents.get('other', 'heard', 'notes:a') !== undefined)
})

test('a command that stops midway is never repeated', async () => {
  const command = { name: 'write-note', address: 'notes:b', input: { text: 'slow' }, commandId: 'lost' }
  expect(await codeOf(ask(command))).toBe('unknown-outcome')
  expect(await codeOf(ask(command))).toBe('unknown-outcome')
})

test('a client reads documents but cannot write them', async () => {
  const place = { plugin: 'notes', collection: 'notes', key: 'notes:a' }
  const document = (await core.call(CLIENT, 'store.get', place)) as StoredDocument
  expect(document.value).toMatchObject({ text: 'hello' })
  expect(await codeOf(core.call(CLIENT, 'store.put', { ...place, value: 1 }))).toBe('invalid-input')
})

test('a write that expects an old version saves nothing', () => {
  const write = { collection: 'pages', key: 'one', value: 1 }
  core.commit('notes', { writes: [write] })
  const late = () => core.commit('notes', { writes: [{ ...write, key: 'two' }, { ...write, expects: 7 }] })
  expect(late).toThrow('changed after')
  expect(core.store.documents.get('notes', 'pages', 'two')).toBeUndefined()
})

test('a secret reaches its plugin, and a client sees only its name', async () => {
  expect(await ask({ name: 'read-note', address: 'other:1' })).toEqual({ text: 'secret-word' })
  const settings = await core.call(CLIENT, 'settings.get', { plugin: 'other' })
  expect(settings).toMatchObject({ values: { token: { env: 'FORGE_TEST_TOKEN' } } })
  expect(JSON.stringify(settings)).not.toContain('secret-word')
})

test('a crashed plugin says so, and comes back', async () => {
  expect(await codeOf(ask({ name: 'read-note', address: 'notes:crash' }))).toBe('unavailable')
  await waitForPlugins(core)
  expect(await ask({ name: 'read-note', address: 'notes:one' })).toEqual({ text: 'notes:one' })
})

test('a plugin is installed from a zip, switched off and removed', async () => {
  const source = makePlugin(makeFolder(), 'zipped', LISTENER)
  const zip = join(folder, 'zipped.zip')
  await Bun.$`cd ${source} && zip -qr ${zip} .`

  await core.call(CLIENT, 'plugins.install', { path: zip })
  await waitForPlugins(core)
  expect(await ask({ name: 'read-note', address: 'zipped:1' })).toEqual({ text: 'none' })

  await core.call(CLIENT, 'plugins.switch', { plugin: 'zipped', isOn: false })
  expect(await codeOf(ask({ name: 'read-note', address: 'zipped:1' }))).toBe('no-answer')
  await core.call(CLIENT, 'plugins.remove', { plugin: 'zipped', isDataDeleted: true })
  expect(core.plugins.all().map(({ id }) => id)).toEqual(['notes', 'other'])
})

test('the core names no vendor', () => {
  const source = join(import.meta.dir, '..', 'src')
  const files = [...new Bun.Glob('**/*.ts').scanSync({ cwd: source, absolute: true })]
  const text = files.map(path => readFileSync(path, 'utf8')).join('\n')
  expect(text).not.toMatch(/github|jira|teamcity|datadog|claude/iu)
})
