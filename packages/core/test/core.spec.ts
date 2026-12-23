import { afterAll, beforeAll, expect, test } from 'bun:test'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { contracts } from '../../contracts/src'
import type { StoredDocument } from '../../sdk/src/core-types'
import { Core } from '../src/core'
import { readPlugin } from '../src/plugins/manifest'
import { CLIENT, makeFolder, makePlugin, waitForPlugins, waitUntil } from './fixtures'

const NOTES = `
let writes = 0
plugin
  .offer('note.read@1', async ({ address, input }) => {
    if (address === 'notes:slow') await Bun.sleep(3000)
    if (address === 'notes:bad') return { text: 5 }
    if (address === 'notes:gone') return undefined
    if (address === 'notes:crash') process.exit(3)
    return { text: address, extra: 'dropped' }
  })
  .offer('note.write@1', async ({ address, input, core }) => {
    if (input.text === 'slow') await Bun.sleep(3000)
    writes += 1
    await core.commit({
      writes: [{ collection: 'notes', key: address, value: { text: input.text, writes } }],
      links: [{ from: address, name: 'note.next', to: 'other:1' }],
      events: [{ name: 'note.changed@1', address }],
    })
    return { writes }
  })
  .start()
`
const LISTENER = `
plugin
  .offer('note.read@1', ({ address, settings }) => ({ text: String(settings.token ?? 'none') }))
  .on('note.changed@1', async (event, { core }) => { await core.put('heard', event.address, event.id) })
  .start()
`
const TOKEN_SETTINGS = {
  type: 'object',
  properties: {
    token: { title: 'Token', description: 'A test token.', secret: true, default: { env: 'FORGE_TEST_TOKEN' } },
  },
}

const OTHER_MANIFEST = { settings: TOKEN_SETTINGS, bridges: { 'note.read@1': ['books'] } }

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
  const answer = await ask({ contract: 'note.read@1', address: 'notes:one' })
  expect(answer).toEqual({ text: 'notes:one' })
})

test('many addresses are answered in order, each with its own problem', async () => {
  const addresses = ['notes:gone', 'other:1', 'nobody:1', 'notes:bad', 'notes:one']
  const answers = (await ask({ contract: 'note.read@1', addresses })) as { problem?: { code: string } }[]
  const codes = answers.map(({ problem }) => problem?.code)
  expect(codes).toEqual(['no-answer', undefined, 'no-answer', 'invalid-answer', undefined])
})

test('a bridge answers for the addresses of another plugin', async () => {
  expect(await ask({ contract: 'note.read@1', address: 'books:1' })).toEqual({ text: 'secret-word' })
})

test('without an address the user has to choose between two plugins', async () => {
  expect(await codeOf(ask({ contract: 'note.read@1' }))).toBe('choose-provider')
})

test('a slow answer times out', async () => {
  expect(await codeOf(ask({ contract: 'note.read@1', address: 'notes:slow' }))).toBe('timeout')
})

test('the same action is done once, and its commit reaches the listener', async () => {
  const action = { contract: 'note.write@1', address: 'notes:a', input: { text: 'hello' }, actionId: 'first' }
  const [once, twice] = [await ask(action), await ask(action)]
  expect(once).toEqual(twice)

  const changed = { ...action, input: { text: 'different' } }
  expect(await codeOf(ask(changed))).toBe('invalid-input')

  const links = await core.call(CLIENT, 'links', { from: 'notes:a' })
  expect(links).toMatchObject([{ name: 'note.next', to: 'other:1', by: 'notes' }])
  await waitUntil(() => core.store.documents.get('other', 'heard', 'notes:a') !== undefined)
})

test('an action that stops midway is never repeated', async () => {
  const action = { contract: 'note.write@1', address: 'notes:b', input: { text: 'slow' }, actionId: 'lost' }
  expect(await codeOf(ask(action))).toBe('unknown-outcome')
  expect(await codeOf(ask(action))).toBe('unknown-outcome')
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
  expect(late).toThrow('changed since')
  expect(core.store.documents.get('notes', 'pages', 'two')).toBeUndefined()
})

test('a secret reaches its plugin, and a client sees only its name', async () => {
  expect(await ask({ contract: 'note.read@1', address: 'other:1' })).toEqual({ text: 'secret-word' })
  const settings = await core.call(CLIENT, 'settings.get', { plugin: 'other' })
  expect(settings).toMatchObject({ values: { token: { env: 'FORGE_TEST_TOKEN' } } })
  expect(JSON.stringify(settings)).not.toContain('secret-word')
})

test('a crashed plugin says so, and comes back', async () => {
  expect(await codeOf(ask({ contract: 'note.read@1', address: 'notes:crash' }))).toBe('unavailable')
  await waitForPlugins(core)
  expect(await ask({ contract: 'note.read@1', address: 'notes:one' })).toEqual({ text: 'notes:one' })
})

test('a plugin is installed from a zip, switched off and removed', async () => {
  const source = makePlugin(makeFolder(), 'zipped', LISTENER)
  const zip = join(folder, 'zipped.zip')
  await Bun.$`cd ${source} && zip -qr ${zip} .`

  await core.call(CLIENT, 'plugins.install', { path: zip })
  await waitForPlugins(core)
  expect(await ask({ contract: 'note.read@1', address: 'zipped:1' })).toEqual({ text: 'none' })

  await core.call(CLIENT, 'plugins.switch', { plugin: 'zipped', isOn: false })
  expect(await codeOf(ask({ contract: 'note.read@1', address: 'zipped:1' }))).toBe('no-answer')
  await core.call(CLIENT, 'plugins.remove', { plugin: 'zipped', isDataDeleted: true })
  expect(core.plugins.all().map(({ id }) => id)).toEqual(['notes', 'other'])
})

test('every contract forge ships can be read back by the core', () => {
  const path = makePlugin(makeFolder(), 'everything', '', { offers: [], sends: [] })
  writeFileSync(join(path, 'contracts.json'), JSON.stringify(contracts))
  expect(readPlugin(path).contracts).toHaveLength(contracts.length)
})

test('the core names no vendor', () => {
  const source = join(import.meta.dir, '..', 'src')
  const files = [...new Bun.Glob('**/*.ts').scanSync({ cwd: source, absolute: true })]
  const text = files.map(path => readFileSync(path, 'utf8')).join('\n')
  expect(text).not.toMatch(/github|jira|teamcity|datadog|claude/iu)
})
