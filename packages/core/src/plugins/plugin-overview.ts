import { existsSync, statSync } from 'node:fs'
import { join } from 'node:path'

import type { Schema } from '@imhalawa/forge-sdk/json-schema'
import { toProblem } from '@imhalawa/forge-sdk/problem'
import type { InstalledPlugin } from '../store/plugin-store'
import { readPlugin, type Manifest, type PluginPackage } from './manifest'
import type { PluginProcess, ProcessState } from './plugin-process'

export type PluginOverview = {
  id: string
  name: string
  version: string
  isOn: boolean
  isBuiltIn: boolean
  state: ProcessState | 'elsewhere'
  problem?: string
  manifest?: Manifest
  settings?: Schema
  built?: string
}

export type PluginPreview = {
  manifest: Manifest
  settings?: Schema
  replaces?: string
}

export type LoadedPlugin = { plugin: PluginPackage; process?: PluginProcess }

type Read = Partial<PluginPackage> & { unreadable?: string }

const readFrom = (folder: string): Read => {
  try {
    return readPlugin(folder)
  } catch (error) {
    return { unreadable: toProblem(error).message }
  }
}

const builtAt = (folder: string): string | undefined => {
  const page = join(folder, 'page')
  return existsSync(page) ? String(Math.round(statSync(page).mtimeMs)) : undefined
}

export const overviewOf = (
  installed: InstalledPlugin,
  isBuiltIn: boolean,
  loaded?: LoadedPlugin,
): PluginOverview => {
  const { id, version, isOn, problem, folder } = installed
  if (loaded) {
    const { manifest, settings } = loaded.plugin
    const state = loaded.process?.state ?? 'running'
    const built = builtAt(loaded.plugin.folder)
    return { id, name: manifest.name, version, isOn, isBuiltIn, state, problem, manifest, settings, built }
  }

  const { manifest, settings, unreadable } = readFrom(folder)
  const state = manifest?.runsIn ? 'elsewhere' : 'stopped'
  const name = manifest?.name ?? id
  return { id, name, version, isOn, isBuiltIn, state, problem: unreadable ?? problem, manifest, settings }
}
