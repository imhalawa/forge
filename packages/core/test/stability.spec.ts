import { expect, test } from 'bun:test'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { Core } from '../src/core'
import { takeLock } from '../src/lock'
import { CLIENT, makeFolder, makePlugin, waitForPlugins } from './fixtures'

const ANSWERING = "plugin.offer('read-note', () => ({ text: 'hello' })).start()"
const QUESTIONS = 200
const OLD_MILLISECONDS = 40 * 24 * 60 * 60 * 1000

const startCore = (folder: string): Core => new Core(folder, join(folder, 'core.sock'))
const codeOf = (work: Promise<unknown>) => work.then(() => 'fine', problem => problem.code)

test('questions on their way to a plugin that dies are refused, and the core goes on', async () => {
  const folder = makeFolder()
  const core = startCore(folder)
  core.plugins.addFolder(makePlugin(folder, 'notes', `console.error(process.pid)\n${ANSWERING}`))
  core.plugins.startInstalled()
  await waitForPlugins(core)

  const processId = Number(await Bun.file(join(folder, 'core', 'logs', 'notes.log')).text())
  process.kill(processId, 'SIGKILL')
  const asked = Array.from({ length: QUESTIONS }, (_, index) =>
    core.call(CLIENT, 'request', { name: 'read-note', address: `notes:${index}` }),
  )
  expect(new Set(await Promise.all(asked.map(codeOf)))).toEqual(new Set(['unavailable']))

  await waitForPlugins(core)
  expect(await core.call(CLIENT, 'request', { name: 'read-note', address: 'notes:1' })).toEqual({ text: 'hello' })
  await core.stop()
})

test('one core at a time, and what a dead one left behind never blocks the next', () => {
  const folder = makeFolder()
  writeFileSync(join(folder, 'core.pid'), String(process.ppid))

  const release = takeLock(folder)
  expect(release).toBeDefined()
  expect(takeLock(folder)).toBeUndefined()

  release?.()
  expect(existsSync(join(folder, 'core.pid'))).toBe(false)
  takeLock(folder)?.()
})

test('old events and commands are forgotten at the start', async () => {
  const folder = makeFolder()
  const before = startCore(folder)
  const event = { name: 'plugin-updated', data: {} }
  before.store.commit('notes', { events: [event, event] })
  before.store.commands.begin('old', 'asked')
  before.store.commands.finish('old', { value: {} })
  const { database } = before.store as unknown as { database: { run: (sql: string, values: number[]) => void } }
  database.run('update events set at = at - ?', [OLD_MILLISECONDS])
  database.run('update commands set at = at - ?', [OLD_MILLISECONDS])
  await before.stop()

  const after = startCore(folder)
  expect(after.store.commands.get('old')).toBeUndefined()
  expect(after.store.events.after(['plugin-updated'], 0)).toHaveLength(1)
  await after.stop()
})

test('a settings file that is broken by hand is named', async () => {
  const folder = makeFolder()
  mkdirSync(join(folder, 'config', 'plugins'), { recursive: true })
  writeFileSync(join(folder, 'config', 'plugins', 'notes.json'), '{ "token": ')
  const core = startCore(folder)
  core.plugins.addFolder(makePlugin(folder, 'notes', ANSWERING))

  await expect(core.call(CLIENT, 'settings.get', { plugin: 'notes' })).rejects.toThrow('notes.json is not valid JSON')
  await core.stop()
})

test('a plugin that no longer comes with forge is forgotten', async () => {
  const folder = makeFolder()
  const core = new Core(folder, join(folder, 'core.sock'))
  const builtIn = makePlugin(folder, 'notes', ANSWERING)
  core.plugins.addFolder(builtIn)
  rmSync(builtIn, { recursive: true })
  core.plugins.forgetMissing()

  expect(core.plugins.all()).toEqual([])
  await core.stop()
})

test('a plugin that comes with forge is switched off, not removed, and an added one replaces it', async () => {
  const folder = makeFolder()
  const builtIn = makePlugin(folder, 'notes', ANSWERING)
  const core = startCore(folder)
  core.plugins.addFolder(builtIn)
  await expect(core.plugins.remove('notes', false)).rejects.toThrow('Switch it off instead')

  const newer = makePlugin(makeFolder(), 'notes', ANSWERING, { version: '2.0.0' })
  const zip = join(mkdtempSync(join(folder, 'zip-')), 'notes.zip')
  await Bun.$`cd ${newer} && zip -qr ${zip} .`
  await core.plugins.install(zip)
  core.plugins.addFolder(builtIn)

  expect(core.plugins.all()).toMatchObject([{ version: '2.0.0', isBuiltIn: false }])
  await core.stop()
})
