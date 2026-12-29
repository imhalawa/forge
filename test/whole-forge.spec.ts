import { afterAll, beforeAll, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { listTools } from '../plugins/claude/src/mcp/agent-tools'
import { buildWeb, pluginNames } from '../tools/build-plugins'
import { makeForge, RUNS_IN_CLAUDE, shippedPlugin } from './running-forge'

const START_MILLISECONDS = 30_000
const forge = makeForge('forge-whole-')
const { home, core, start, list, isReady } = forge
let program: Bun.Subprocess

const webLink = () => core.call('web.link', {}) as Promise<{ url: string }>

const pageStatus = async (): Promise<number> => {
  await forge.waitUntil(() => webLink().then(() => true, () => false))
  const { url } = await webLink()
  const page = await fetch(new URL(url).origin)
  return page.status
}

beforeAll(async () => {
  await forge.build(Object.fromEntries(pluginNames().map(id => [id, shippedPlugin(id)])))
  await buildWeb(forge.web)
  program = start()
  await forge.waitUntil(isReady)
}, START_MILLISECONDS)

afterAll(() => forge.stop(program))

test('every plugin runs, without a problem', async () => {
  const all = await list()
  expect(all.filter(({ problem }) => problem)).toEqual([])
  expect(all.find(({ id }) => id === RUNS_IN_CLAUDE)?.state).toBe('elsewhere')
})

test('nobody asks for something no plugin offers', async () => {
  const all = (await core.call('plugins.list', {})) as { manifest: { asks?: string[]; offers: string[] } }[]
  const offers = new Set(all.flatMap(({ manifest }) => manifest.offers))
  expect(all.flatMap(({ manifest }) => manifest.asks ?? []).filter(name => !offers.has(name))).toEqual([])
})

test('the tree, the web page and the tools of an agent answer', async () => {
  expect(await core.request<object>('read-tree')).toMatchObject({ roots: [] })
  expect(await pageStatus()).toBe(200)
  expect((await listTools(core)).map(({ name }) => name)).toContain('read-tree')
})

test('a second core leaves the first alone', async () => {
  expect(await start().exited).toBe(0)
  expect(await isReady()).toBe(true)
}, START_MILLISECONDS)

test('a core that is killed leaves no plugin behind, and starts again', async () => {
  program.kill('SIGKILL')
  await program.exited
  program = start()
  await forge.waitUntil(isReady)
  expect(await pageStatus()).toBe(200)
}, START_MILLISECONDS)

test('nothing went wrong on the way', () => {
  const logs = [...new Bun.Glob('*.log').scanSync({ cwd: join(home, 'core', 'logs'), absolute: true })]
  expect(logs.map(path => readFileSync(path, 'utf8')).join('')).toBe('')
})
