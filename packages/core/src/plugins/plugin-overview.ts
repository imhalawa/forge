import { toProblem } from '../../../sdk/src/problem'
import type { InstalledPlugin } from '../store/plugin-store'
import { readPlugin, type Manifest, type PluginPackage } from './manifest'
import type { PluginProcess, ProcessState } from './plugin-process'

export type PluginOverview = {
  id: string
  name: string
  version: string
  isOn: boolean
  state: ProcessState | 'elsewhere'
  problem?: string
  manifest?: Manifest
}

export type PluginPreview = {
  manifest: Manifest
  replaces?: string
}

export type LoadedPlugin = { plugin: PluginPackage; process: PluginProcess }

const readFrom = (folder: string): { manifest?: Manifest; unreadable?: string } => {
  try {
    return { manifest: readPlugin(folder).manifest }
  } catch (error) {
    return { unreadable: toProblem(error).message }
  }
}

export const overviewOf = (installed: InstalledPlugin, loaded?: LoadedPlugin): PluginOverview => {
  const { id, version, isOn, problem, folder } = installed
  if (loaded) {
    const { manifest } = loaded.plugin
    return { id, name: manifest.name, version, isOn, state: loaded.process.state, problem, manifest }
  }

  const { manifest, unreadable } = readFrom(folder)
  const state = manifest?.runsIn ? 'elsewhere' : 'stopped'
  return { id, name: manifest?.name ?? id, version, isOn, state, problem: unreadable ?? problem, manifest }
}
