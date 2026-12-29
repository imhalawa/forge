import { afterAll, expect, test } from 'bun:test'
import { rmSync } from 'node:fs'
import { join } from 'node:path'

import { Core } from '../src/core'
import { CLIENT, makeFolder, makePlugin, waitForPlugins } from './fixtures'

const folder = makeFolder()
const core = new Core(folder, join(folder, 'core.sock'))
afterAll(() => core.stop())

const source = makeFolder()
const made = makePlugin(source, 'widget', '')

const zipOf = async (name: string, hasProcess: boolean): Promise<string> => {
  const plugin = makePlugin(makeFolder(), 'widget', 'await plugin.start()', name === 'there' ? { runsIn: 'Acme' } : {})
  if (!hasProcess) rmSync(join(plugin, 'main.js'))
  const zip = join(source, `${name}.zip`)
  await Bun.$`cd ${plugin} && zip -qr ${zip} .`
  return zip
}

const saidBy = async (act: () => Promise<unknown>): Promise<string[]> => {
  const said = () => core.store.events.after(['plugin-updated'], 0)
  const before = said().length
  await act()
  return said().slice(before).map(event => (event.data as { state: string }).state)
}

test('switching a plugin without a process is announced', async () => {
  rmSync(join(made, 'main.js'))
  core.plugins.addFolder(made)
  core.plugins.startInstalled()

  expect(await saidBy(() => core.call(CLIENT, 'plugins.switch', { plugin: 'widget', isOn: false }))).toEqual(['stopped'])
  expect(await saidBy(() => core.call(CLIENT, 'plugins.switch', { plugin: 'widget', isOn: true }))).toEqual(['running'])
})

test('installing and removing a plugin without a process are announced once', async () => {
  core.store.plugins.remove('widget')
  const plain = await zipOf('plain', false)

  expect(await saidBy(() => core.call(CLIENT, 'plugins.install', { path: plain }))).toEqual(['running'])
  expect(await saidBy(() => core.call(CLIENT, 'plugins.remove', { plugin: 'widget' }))).toEqual(['stopped'])
})

test('a version without a process that replaces one with a process is announced after it is saved', async () => {
  await core.call(CLIENT, 'plugins.install', { path: await zipOf('busy', true) })
  await waitForPlugins(core)
  const plain = await zipOf('plain-again', false)
  const said = await saidBy(() => core.call(CLIENT, 'plugins.install', { path: plain }))

  expect(said).toEqual(['stopped', 'running'])
})

test('installing a plugin that runs elsewhere is announced', async () => {
  const there = await zipOf('there', false)

  expect(await saidBy(() => core.call(CLIENT, 'plugins.install', { path: there }))).toContain('stopped')
})
