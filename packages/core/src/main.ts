import { existsSync, mkdirSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { forgeFolder, socketPath } from '@imhalawa/forge-sdk/client'
import { logProblem } from '@imhalawa/forge-sdk/log'
import { Core } from './core'
import { takeLock } from './lock'
import { serve } from './server'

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

const start = (builtInPlugins: string): void => {
  const folder = forgeFolder()
  mkdirSync(folder, { recursive: true })
  const release = takeLock(folder)
  if (!release) {
    console.error('The forge core is already running.')
    return
  }

  const socket = socketPath(folder)
  const core = new Core(folder, socket)
  const server = serve(core, socket)
  addBuiltInPlugins(core, builtInPlugins)
  core.plugins.forgetMissing()
  core.plugins.startInstalled()

  const stop = async (): Promise<void> => {
    await server.stop(true)
    await core.stop()
    release()
    process.exit(0)
  }
  process.once('SIGTERM', stop)
  process.once('SIGINT', stop)
}

const [builtInPlugins = 'plugins'] = process.argv.slice(2)
start(resolve(builtInPlugins))
