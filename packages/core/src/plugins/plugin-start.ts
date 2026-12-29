import { existsSync } from 'node:fs'
import { join } from 'node:path'

import type { Parameters } from '@imhalawa/forge-sdk/message'
import type { PluginPackage } from './manifest'
import { PluginProcess, type ProcessState } from './plugin-process'

type Core = {
  environment: Record<string, string>
  handle: (plugin: string, method: string, parameters: Parameters) => Promise<unknown>
  changed: (plugin: string, state: ProcessState) => void
}

export const processFor = (
  plugin: PluginPackage,
  { environment, handle, changed }: Core,
  logPath: string,
  noted: (problem?: string) => void,
): PluginProcess | undefined => {
  const { id } = plugin.manifest
  if (!existsSync(join(plugin.folder, 'main.js'))) return undefined
  return new PluginProcess({
    plugin,
    environment,
    logPath,
    handle: (method, parameters) => handle(id, method, parameters),
    changed: (state, problem) => {
      noted(problem)
      changed(id, state)
    },
  })
}
