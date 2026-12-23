import { afterAll, beforeAll, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

import { connectClient } from '../packages/sdk/src'
import { listTools } from '../plugins/claude/src/mcp/agent-tools'

type Overview = { id: string; state: string; problem?: string }

const FORGE = resolve(import.meta.dir, '..')
const MAIN = join(FORGE, 'packages', 'core', 'src', 'main.ts')
const BUILDER = join(FORGE, 'tools', 'build-plugins.ts')
const START_MILLISECONDS = 30_000
const WAIT_MILLISECONDS = 100
const RUNS_IN_CLAUDE = 'claude-mod'

const folder = mkdtempSync(join(tmpdir(), 'forge-whole-'))
const home = join(folder, 'home')
const plugins = join(folder, 'plugins')
const core = connectClient('test', join(home, 'core.sock'))
let program: Bun.Subprocess

const start = (): Bun.Subprocess =>
  Bun.spawn(['bun', MAIN, plugins], { env: { ...process.env, FORGE_HOME: home }, stdout: 'ignore', stderr: 'ignore' })

const list = (): Promise<Overview[]> => core.call('plugins.list', {}) as Promise<Overview[]>

const isReady = async (): Promise<boolean> => {
  const all = await list().catch(() => [])
  const ownPlugins = all.filter(({ id }) => id !== RUNS_IN_CLAUDE)
  return ownPlugins.length > 0 && ownPlugins.every(({ state }) => state === 'running')
}

const waitUntilReady = async (): Promise<void> => {
  while (!(await isReady())) await Bun.sleep(WAIT_MILLISECONDS)
}

const pageStatus = async (): Promise<number> => {
  const { url } = await core.request<{ url: string }>('read-web-link')
  const page = await fetch(new URL(url).origin)
  return page.status
}

beforeAll(async () => {
  const build = `const { buildPlugins } = await import('${BUILDER}'); await buildPlugins(undefined, '${plugins}')`
  await Bun.$`bun -e ${build}`.quiet()
  program = start()
  await waitUntilReady()
}, START_MILLISECONDS)

afterAll(async () => {
  program.kill('SIGTERM')
  await program.exited
  rmSync(folder, { recursive: true, force: true })
})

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
  await waitUntilReady()
  expect(await pageStatus()).toBe(200)
}, START_MILLISECONDS)

test('nothing went wrong on the way', () => {
  const logs = [...new Bun.Glob('*.log').scanSync({ cwd: join(home, 'core', 'logs'), absolute: true })]
  expect(logs.map(path => readFileSync(path, 'utf8')).join('')).toBe('')
})
