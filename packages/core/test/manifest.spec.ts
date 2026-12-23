import { afterAll, expect, test } from 'bun:test'
import { existsSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { Core } from '../src/core'
import { readPlugin } from '../src/plugins/manifest'
import type { PluginPreview } from '../src/plugins/plugin-overview'
import { CLIENT, type Extra, makeFolder, makePlugin, waitForPlugins } from './fixtures'

const ANSWERING = "plugin.offer('read-note', () => ({ text: 'hello' })).start()"
const UNEXPLAINED = { type: 'object', properties: { size: { type: 'string' } } }
const RUNS_ELSEWHERE = { run: undefined, runsIn: 'the editor', offers: [], sends: [] }

const folder = makeFolder()
const core = new Core(folder, join(folder, 'core.sock'))
afterAll(() => core.stop())

const readWith = (extra: Extra) => () => readPlugin(makePlugin(makeFolder(), 'sample', '', extra))
const overviewOf = (id: string) => core.plugins.all().find(plugin => plugin.id === id)

const zipOf = async (source: string): Promise<string> => {
  const zip = join(makeFolder(), 'plugin.zip')
  await Bun.$`cd ${source} && zip -qr ${zip} .`
  return zip
}

test.each([
  ['a missing description', { description: undefined }, 'description: is required'],
  ['a misspelled field', { agentTool: [] }, 'agentTool: is not a field forge knows'],
  ['a misspelled field inside another', { uses: { programs: [], websites: [], files: [] } }, 'uses.files: is not'],
  ['an author link that is no web address', { author: { name: 'Acme', url: 'javascript:1' } }, 'author.url'],
  ['a newer forge, before anything else', { minForgeVersion: '99.0.0', later: 1 }, 'needs forge 99.0.0'],
  ['a setting nobody explained', { settings: UNEXPLAINED }, 'settings size'],
  ['a view nobody answers', { views: [{ id: 'all', title: 'All', icon: 'story' }] }, 'must offer read-view'],
  ['an agent tool of another plugin', { agentTools: ['read-ticket'] }, 'read-ticket, which it does not offer'],
  ['no way to run', { run: undefined }, 'either "run" or "runsIn"'],
  ['two ways to run', { runsIn: 'the editor' }, 'either "run" or "runsIn"'],
])('refuses %s', (_, extra, reason) => {
  expect(readWith(extra)).toThrow(reason)
})

test('a plugin that is off, or unreadable, is still listed', async () => {
  const source = makePlugin(folder, 'notes', ANSWERING)
  core.plugins.addFolder(source)
  core.plugins.startInstalled()
  await waitForPlugins(core)

  await core.plugins.switch('notes', false)
  expect(overviewOf('notes')).toMatchObject({ state: 'stopped', manifest: { description: 'The notes plugin.' } })

  writeFileSync(join(source, 'manifest.json'), '{')
  expect(overviewOf('notes')).toMatchObject({ name: 'notes', problem: 'manifest.json is not valid JSON.' })
})

test('a plugin that runs elsewhere is listed, and never started or switched', async () => {
  core.plugins.addFolder(makePlugin(folder, 'panel', '', RUNS_ELSEWHERE))
  core.plugins.startInstalled()

  expect(overviewOf('panel')).toMatchObject({ state: 'elsewhere', isOn: true })
  expect(core.plugins.switch('panel', false)).rejects.toThrow('runs in the editor')
})

test('looking into a zip installs and starts nothing', async () => {
  const path = await zipOf(makePlugin(makeFolder(), 'zipped', ANSWERING))
  const preview = (await core.call(CLIENT, 'plugins.inspect', { path })) as PluginPreview

  expect(preview).toMatchObject({ manifest: { id: 'zipped', description: 'The zipped plugin.' } })
  expect(preview.replaces).toBeUndefined()
  expect(overviewOf('zipped')).toBeUndefined()
  expect(readdirSync(join(folder, 'core', 'plugins'))).toEqual([])

  const known = await zipOf(makePlugin(makeFolder(), 'panel', '', { ...RUNS_ELSEWHERE, version: '2.0.0' }))
  expect(await core.plugins.inspect(known)).toMatchObject({ replaces: '1.0.0' })
})

test('a zip that is no plugin says why, and leaves nothing behind', async () => {
  const path = await zipOf(makePlugin(makeFolder(), 'broken', '', { icon: undefined }))
  expect(core.plugins.inspect(path)).rejects.toThrow('icon: is required')
  expect(existsSync(path)).toBe(true)
  await Bun.sleep(100)
  expect(readdirSync(join(folder, 'core', 'plugins'))).toEqual([])
})
