import { existsSync, mkdirSync, openSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'

import { connectClient, forgeFolder, readOldConfig } from '../packages/sdk/src'
import { installPackages } from './install-packages'

type OldSettings = { teamcityTokens?: Record<string, string> }

const FORGE = resolve(import.meta.dir, '..')
const WAIT_STEPS = 60
const WAIT_MILLISECONDS = 250

const writeOnce = (path: string, settings: object): void => {
  if (existsSync(path)) return
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, `${JSON.stringify(settings, undefined, 2)}\n`)
}

const writeFirstSettings = (folder: string): void => {
  const config = join(folder, 'config')
  const claudeSettings = join(homedir(), '.claude', 'settings.json')
  writeOnce(join(config, 'core.json'), { secretSources: [claudeSettings], providers: {} })

  const old = readOldConfig('settings.json') as OldSettings | undefined
  const tokens = Object.entries(old?.teamcityTokens ?? {})
  if (tokens.length === 0) return

  const servers = Object.fromEntries(tokens.map(([server, env]) => [server, { token: { env } }]))
  writeOnce(join(config, 'plugins', 'teamcity.json'), { servers })
}

const startCore = (folder: string, plugins: string): void => {
  const main = join(FORGE, 'packages', 'core', 'src', 'main.ts')
  const logs = join(folder, 'core', 'logs')
  mkdirSync(logs, { recursive: true })
  const log = openSync(join(logs, 'core.log'), 'a')

  const core = Bun.spawn(['bun', main, plugins], { stdin: 'ignore', stdout: log, stderr: log, detached: true })
  core.unref()
}

const readLink = async (): Promise<string | undefined> => {
  try {
    const { url } = await connectClient('launcher').request<{ url: string }>('read-web-link')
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
  throw new Error(`Forge did not start. Look in ${join(forgeFolder(), 'core', 'logs')}.`)
}

const folder = forgeFolder()
const running = await readLink()
if (running) {
  console.log(`${running}\nForge was already running. To load changed code: bun run stop, then bun run start.`)
  process.exit(0)
}

await installPackages()
const { buildPlugins } = await import('./build-plugins')
const plugins = await buildPlugins()
writeFirstSettings(folder)
startCore(folder, plugins)
console.log(await waitForLink())
