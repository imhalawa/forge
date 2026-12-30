import { existsSync, mkdirSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { forgeFolder, socketPath } from '@imhalawa/forge-sdk/client'
import { logProblem } from '@imhalawa/forge-sdk/log'
import { Core } from './core'
import { readCoreSettings } from './core-settings'
import { takeLock } from './lock'
import { pluginEnvironment } from './plugins/environment'
import { serve } from './server'
import { WebProcess } from './web-process'

const addBuiltInPlugins = (core: Core, folder: string): void => {
  if (!existsSync(folder)) return
  for (const name of readdirSync(folder)) {
    try {
      core.plugins.addFolder(join(folder, name))
    } catch (error) {
      logProblem(error)
    }
  }
}

const webProcess = (folder: string, socket: string, webFolder: string): WebProcess =>
  new WebProcess({
    folder: webFolder,
    port: readCoreSettings(folder).web.port,
    dataFolder: join(folder, 'data', 'web'),
    logPath: join(folder, 'core', 'logs', 'web.log'),
    environment: pluginEnvironment(folder, socket),
  })

const start = (builtInPlugins: string, themes: string, webFolder?: string): void => {
  const folder = forgeFolder()
  mkdirSync(folder, { recursive: true })
  const release = takeLock(folder)
  if (!release) {
    console.error('Forge is already running.')
    return
  }

  const socket = socketPath(folder)
  const core = new Core(folder, socket, themes)
  const server = serve(core, socket)
  addBuiltInPlugins(core, builtInPlugins)
  core.plugins.forgetMissing()
  core.plugins.startInstalled()
  if (webFolder) core.web = webProcess(folder, socket, webFolder)
  core.web?.start()

  const stop = async (): Promise<void> => {
    await core.web?.stop()
    await server.stop(true)
    await core.stop()
    release()
    process.exit(0)
  }
  process.once('SIGTERM', stop)
  process.once('SIGINT', stop)
}

const SHIPPED_THEMES = join(import.meta.dir, '..', '..', '..', 'themes')
const [builtInPlugins = 'plugins', themes = SHIPPED_THEMES, webFolder] = process.argv.slice(2)
start(resolve(builtInPlugins), resolve(themes), webFolder && resolve(webFolder))
