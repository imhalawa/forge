import { existsSync, mkdirSync, openSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'

import { connectClient, forgeFolder } from '../packages/sdk/src'
import { buildAllPlugins } from './build-plugins'

const FORGE = resolve(import.meta.dir, '..')
const WAIT_STEPS = 60
const WAIT_MILLISECONDS = 250

const writeFirstSettings = (folder: string): void => {
  const path = join(folder, 'config', 'core.json')
  if (existsSync(path)) return

  const claudeSettings = join(homedir(), '.claude', 'settings.json')
  const settings = { secretSources: [claudeSettings], providers: {} }
  mkdirSync(join(folder, 'config'), { recursive: true })
  writeFileSync(path, `${JSON.stringify(settings, undefined, 2)}\n`)
}

const startCore = (folder: string, plugins: string): void => {
  const main = join(FORGE, 'packages', 'core', 'src', 'main.ts')
  const logs = join(folder, 'core', 'logs')
  mkdirSync(logs, { recursive: true })
  const log = openSync(join(logs, 'core.log'), 'a')

  const core = Bun.spawn(['bun', main, plugins], { stdin: 'ignore', stdout: log, stderr: log, detached: true })
  core.unref()
}

const waitForLink = async (): Promise<string> => {
  const core = connectClient('launcher')
  for (let step = 0; step < WAIT_STEPS; step += 1) {
    try {
      const { url } = await core.request<{ url: string }>('web.link@1')
      return url
    } catch {
      await Bun.sleep(WAIT_MILLISECONDS)
    }
  }
  throw new Error(`Forge did not start. Look in ${join(forgeFolder(), 'core', 'logs')}.`)
}

const folder = forgeFolder()
const plugins = await buildAllPlugins()
writeFirstSettings(folder)
startCore(folder, plugins)
console.log(await waitForLink())
