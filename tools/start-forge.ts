import { existsSync, mkdirSync, openSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'

import { connectClient, forgeFolder } from '../packages/sdk/src'
import { installPackages } from './install-packages'

const FORGE = resolve(import.meta.dir, '..')
const WAIT_STEPS = 60
const WAIT_MILLISECONDS = 250

const writeFirstSettings = (folder: string): void => {
  const path = join(folder, 'config', 'core.json')
  if (existsSync(path)) return

  const claudeSettings = join(homedir(), '.claude', 'settings.json')
  const settings = { secretSources: [claudeSettings], providers: {} }
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, `${JSON.stringify(settings, undefined, 2)}\n`)
}

const startCore = (folder: string, plugins: string, web: string): void => {
  const main = join(FORGE, 'packages', 'core', 'src', 'main.ts')
  const logs = join(folder, 'core', 'logs')
  mkdirSync(logs, { recursive: true })
  const log = openSync(join(logs, 'core.log'), 'a')

  const command = ['bun', main, plugins, join(FORGE, 'themes'), web]
  const core = Bun.spawn(command, { stdin: 'ignore', stdout: log, stderr: log, detached: true })
  core.unref()
}

const readLink = async (): Promise<string | undefined> => {
  try {
    const { url } = (await connectClient('launcher').call('web.link', {})) as { url: string }
    return url
  } catch {
    return undefined
  }
}

const waitForLink = async (): Promise<string> => {
  for (let step = 0; step < WAIT_STEPS; step += 1) {
    const link = await readLink()
    if (link) return link
    await Bun.sleep(WAIT_MILLISECONDS)
  }
  throw new Error(`Forge did not start. Check the logs in ${join(forgeFolder(), 'core', 'logs')}.`)
}

const folder = forgeFolder()
const running = await readLink()
if (running) {
  console.log(`${running}\nForge is already running. To load code changes, run bun run stop, then bun run start.`)
  process.exit(0)
}

await installPackages()
const { buildPlugins, buildWeb, clearBuild } = await import('./build-plugins')
clearBuild()
const plugins = await buildPlugins()
const web = await buildWeb()
writeFirstSettings(folder)
startCore(folder, plugins, web)
console.log(await waitForLink())
