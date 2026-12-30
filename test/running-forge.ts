import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

import { connectClient } from '../packages/sdk/src'

type Overview = { id: string; state: string; problem?: string }

const FORGE = resolve(import.meta.dir, '..')
const MAIN = join(FORGE, 'packages', 'core', 'src', 'main.ts')
const WAIT_MILLISECONDS = 100
const LONGEST_WAIT_MILLISECONDS = 25_000
export const RUNS_IN_CLAUDE = 'claude-mod'

export const makeForge = (name: string) => {
  const folder = mkdtempSync(join(tmpdir(), name))
  const home = join(folder, 'home')
  const plugins = join(folder, 'plugins')
  const web = join(folder, 'web')
  const core = connectClient('test', join(home, 'core.sock'))

  const start = (): Bun.Subprocess => {
    const command = ['bun', MAIN, plugins, join(FORGE, 'themes'), ...(existsSync(web) ? [web] : [])]
    return Bun.spawn(command, { env: { ...process.env, FORGE_HOME: home }, stdout: 'ignore', stderr: 'ignore' })
  }

  const list = (): Promise<Overview[]> => core.call('plugins.list', {}) as Promise<Overview[]>

  const isReady = async (): Promise<boolean> => {
    const all = await list().catch(() => [])
    const ownPlugins = all.filter(({ id }) => id !== RUNS_IN_CLAUDE)
    return ownPlugins.length > 0 && ownPlugins.every(({ state }) => state === 'running')
  }

  const waitUntil = async (isTrue: () => Promise<boolean>): Promise<void> => {
    const end = Date.now() + LONGEST_WAIT_MILLISECONDS
    while (!(await isTrue())) {
      if (Date.now() > end) throw new Error(`Waited too long until ${isTrue}`)
      await Bun.sleep(WAIT_MILLISECONDS)
    }
  }

  const build = async (folders: Record<string, string>): Promise<void> => {
    const builder = join(FORGE, 'packages', 'plugin-builder', 'src', 'build-plugin.ts')
    const building = Object.entries(folders).map(([id, source]) => {
      const output = join(plugins, id)
      const code = `const { buildPlugin } = await import('${builder}'); await buildPlugin('${source}', '${output}')`
      return Bun.$`bun -e ${code}`.quiet()
    })
    await Promise.all(building)
  }

  const stop = async (program: Bun.Subprocess): Promise<void> => {
    program.kill('SIGTERM')
    await program.exited
    rmSync(folder, { recursive: true, force: true })
  }

  return { folder, home, web, core, start, list, isReady, waitUntil, build, stop }
}

export const shippedPlugin = (id: string): string => join(FORGE, 'plugins', id)
export const madeUpVendor = (id: string): string => join(FORGE, 'packages', 'core', 'test', 'vendors', id)
