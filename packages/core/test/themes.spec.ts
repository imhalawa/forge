import { afterEach, beforeEach, expect, test } from 'bun:test'
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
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

test('lists the shipped themes and leaves a broken one out', async () => {
  expect(await list()).toEqual([expect.objectContaining({ id: 'warm', name: 'Warm', isBuiltIn: true })])
})

test('adds a theme from a zip, replaces it and removes it, telling open pages each time', async () => {
  await install(night)
  await install({ ...night, version: '2.0.0' })

  expect(await list()).toEqual([
    expect.objectContaining({ id: 'night', version: '2.0.0', isBuiltIn: false }),
    expect.objectContaining({ id: 'warm' }),
  ])
  await core.call(CLIENT, 'themes.remove', { theme: 'night' })

  expect((await list()).map(theme => theme.id)).toEqual(['warm'])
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
  expect((await list()).map(one => one.id)).toEqual(['warm'])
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
