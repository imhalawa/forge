import { afterEach, beforeEach, expect, test } from 'bun:test'
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { Core } from '../src/core'
import { CLIENT, makeFolder } from './fixtures'

const SHIPPED = resolve(import.meta.dir, '..', '..', '..', 'themes')
const night = { id: 'night', name: 'Night', version: '1.0.0', author: { name: 'Acme' } }

let folder: string
let shipped: string
let core: Core

const write = (root: string, name: string, theme: unknown): string => {
  const path = join(root, name)
  mkdirSync(path, { recursive: true })
  writeFileSync(join(path, 'theme.json'), JSON.stringify(theme))
  return path
}

const zipOf = async (theme: unknown): Promise<string> => {
  const source = write(makeFolder(), 'source', theme)
  const zip = join(makeFolder(), 'theme.zip')
  await Bun.$`cd ${source} && zip -qr ${zip} .`
  return zip
}

const list = async () => await core.call(CLIENT, 'themes.list', {}) as { id: string; isBuiltIn: boolean }[]
const install = async (theme: unknown) => core.call(CLIENT, 'themes.install', { path: await zipOf(theme) })
const problemOf = async (work: Promise<unknown>) =>
  await work.then(() => undefined, (error: { code: string; message: string }) => error)

beforeEach(() => {
  folder = makeFolder()
  shipped = makeFolder()
  write(shipped, 'warm', { ...night, id: 'warm', name: 'Warm' })
  write(shipped, 'broken', { id: 'broken' })
  core = new Core(folder, join(folder, 'core.sock'), shipped)
})

afterEach(async () => {
  await core.stop()
  rmSync(folder, { recursive: true, force: true })
})

test('lists the shipped themes, says what is wrong with a broken one and skips files', async () => {
  writeFileSync(join(shipped, 'notes.md'), 'not a theme')

  expect(await list()).toEqual([
    expect.objectContaining({ id: 'broken', problem: expect.stringContaining('theme.json') }),
    expect.objectContaining({ id: 'warm', name: 'Warm', isBuiltIn: true }),
  ])
})

test('takes a zip of the theme folder and keeps only theme.json, readable', async () => {
  const source = makeFolder()
  const inside = write(source, 'night', night)
  writeFileSync(join(inside, 'extra.bin'), 'x'.repeat(10))
  mkdirSync(join(inside, 'locked'), { mode: 0o555 })
  const zip = join(makeFolder(), 'theme.zip')
  await Bun.$`cd ${source} && zip -qr ${zip} .`
  await core.call(CLIENT, 'themes.install', { path: zip })

  expect(readdirSync(join(folder, 'core', 'themes', 'night'))).toEqual(['theme.json'])
  await core.call(CLIENT, 'themes.remove', { theme: 'night' })
  expect(existsSync(join(folder, 'core', 'themes', 'night'))).toBe(false)
})

test('refuses a theme.json over 100 KB', async () => {
  const problem = await problemOf(install({ ...night, name: 'x'.repeat(200_000) }))

  expect(problem).toMatchObject({ code: 'invalid-theme', message: expect.stringContaining('100 KB') })
  expect(existsSync(join(folder, 'core', 'themes'))).toBe(false)
})

test('two installs of one id at once leave one theme', async () => {
  await Promise.all([install(night), install(night)])

  expect((await list()).filter(theme => theme.id === 'night')).toHaveLength(1)
})

test('an added theme with a shipped id is not listed', async () => {
  write(join(folder, 'core', 'themes'), 'warm', { ...night, id: 'warm' })

  expect((await list()).filter(theme => theme.id === 'warm')).toEqual([expect.objectContaining({ isBuiltIn: true })])
})

test('adds a theme from a zip, replaces it and removes it, telling open pages each time', async () => {
  await install(night)
  await install({ ...night, version: '2.0.0' })

  expect(await list()).toEqual([
    expect.objectContaining({ id: 'broken' }),
    expect.objectContaining({ id: 'night', version: '2.0.0', isBuiltIn: false }),
    expect.objectContaining({ id: 'warm' }),
  ])
  await core.call(CLIENT, 'themes.remove', { theme: 'night' })

  expect((await list()).map(theme => theme.id)).toEqual(['broken', 'warm'])
  expect(core.store.events.after(['theme-updated'], 0)).toHaveLength(3)
})

test.each([
  ['the id forge', { ...night, id: 'forge' }, 'is already taken'],
  ['a shipped id', { ...night, id: 'warm' }, 'is already taken'],
  ['an unknown token', { ...night, light: { paper: '#ffffff' } }, 'names no token paper'],
  ['text no one can read', { ...night, light: { text: '#ffffff' } }, 'under 4.5:1'],
  ['no name', { id: 'x' }, 'theme.json'],
])('refuses %s and keeps nothing', async (_, theme, reason) => {
  const problem = await problemOf(install(theme))

  expect(problem!.message).not.toContain('plugin')
  expect(problem).toMatchObject({ code: 'invalid-theme', message: expect.stringContaining(reason) })
  expect((await list()).map(one => one.id)).toEqual(['broken', 'warm'])
})

test('removes only a theme that was added', async () => {
  expect(await problemOf(core.call(CLIENT, 'themes.remove', { theme: 'warm' }))).toMatchObject({ code: 'refused' })
  expect(await problemOf(core.call(CLIENT, 'themes.remove', { theme: '..' }))).toMatchObject({ code: 'invalid-input' })
  expect(existsSync(join(shipped, 'warm'))).toBe(true)
})

test('the shipped themes all read without problems', async () => {
  await core.stop()
  core = new Core(folder, join(folder, 'core.sock'), SHIPPED)

  expect((await list()).map(theme => theme.id)).toEqual(['contrast', 'warm'])
})
