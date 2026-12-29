import { existsSync, mkdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'

import type { Schema } from '@imhalawa/forge-sdk/json-schema'
import type { Parameters } from '@imhalawa/forge-sdk/message'
import { Problem, toProblem } from '@imhalawa/forge-sdk/problem'
import type { Catalog } from '../catalog'
import type { Store } from '../store/store'
import { readPlugin, type PluginPackage } from './manifest'
import { unpackPlugin } from './plugin-installer'
import { overviewOf, type LoadedPlugin, type PluginOverview, type PluginPreview } from './plugin-overview'
import type { PluginProcess, ProcessState } from './plugin-process'
import { processFor } from './plugin-start'

type Options = {
  folder: string
  environment: Record<string, string>
  store: Store
  catalog: Catalog
  handle: (plugin: string, method: string, parameters: Parameters) => Promise<unknown>
  changed: (plugin: string, state: ProcessState) => void
}

export const ANY_OWNER = 'all'

export class PluginHost {
  private readonly loaded = new Map<string, LoadedPlugin>()

  constructor(private readonly options: Options) {}

  startInstalled(): void {
    for (const { id, folder, isOn } of this.options.store.plugins.all()) {
      if (!isOn) continue
      try {
        this.start(readPlugin(folder))
      } catch (error) {
        this.noteProblem(id, toProblem(error).message)
      }
    }
  }

  addFolder(folder: string): void {
    const { manifest } = readPlugin(folder)
    const known = this.options.store.plugins.get(manifest.id)
    const isReplaced = known && !this.isBuiltIn(known.folder) && existsSync(known.folder)
    if (isReplaced) return

    const isOn = known?.isOn ?? true
    this.options.store.plugins.save({ id: manifest.id, version: manifest.version, folder, isOn })
  }

  forgetMissing(): void {
    const { plugins } = this.options.store
    const isMissing = (folder: string) => this.isBuiltIn(folder) && !existsSync(folder)
    for (const { id, folder } of plugins.all()) if (isMissing(folder)) plugins.remove(id)
  }

  async inspect(zipPath: string): Promise<PluginPreview> {
    const { folder, manifest, settings } = await unpackPlugin(zipPath, this.unpackedFolder)
    rmSync(folder, { recursive: true, force: true })
    return { manifest, settings, replaces: this.options.store.plugins.get(manifest.id)?.version }
  }

  async install(zipPath: string): Promise<PluginOverview> {
    const plugin = await unpackPlugin(zipPath, this.unpackedFolder)
    const { id, version } = plugin.manifest
    const before = this.options.store.plugins.get(id)

    try {
      this.options.catalog.add(id, plugin.definitions)
    } catch (error) {
      rmSync(plugin.folder, { recursive: true, force: true })
      throw error
    }

    await this.stop(id)
    this.options.store.plugins.save({ id, version, folder: plugin.folder, isOn: true })
    this.start(plugin)
    if (before) this.deleteUnpacked(before.folder)
    return this.overview(id)
  }

  async remove(id: string, isDataDeleted: boolean): Promise<void> {
    const installed = this.installed(id)
    if (this.isBuiltIn(installed.folder)) {
      throw new Problem('refused', `${id} comes with Forge, so it cannot be removed. Switch it off instead.`)
    }
    await this.stop(id)
    this.options.store.plugins.remove(id)
    this.deleteUnpacked(installed.folder)
    if (!isDataDeleted) return

    this.options.store.forgetPlugin(id)
    rmSync(this.dataFolder(id), { recursive: true, force: true })
  }

  async switch(id: string, isOn: boolean): Promise<PluginOverview> {
    const installed = this.installed(id)
    const runsIn = this.overview(id).manifest?.runsIn
    if (runsIn) throw new Problem('refused', `${id} runs in ${runsIn}. Switch it on or off there.`)

    await this.stop(id)
    this.options.store.plugins.save({ ...installed, isOn, problem: undefined })
    if (isOn) this.start(readPlugin(installed.folder))
    return this.overview(id)
  }

  all(): PluginOverview[] {
    return this.options.store.plugins.all().map(({ id }) => this.overview(id))
  }

  offering(name: string): string[] {
    const running = [...this.loaded.entries()]
    return running.filter(([, { plugin }]) => plugin.manifest.offers.includes(name)).map(([id]) => id)
  }

  answers(id: string, name: string, owner: string): boolean {
    return this.loaded.get(id)?.plugin.manifest.answersForOthers?.[name]?.includes(owner) ?? false
  }

  answeringFor(name: string, owner: string): string | undefined {
    const answering = (wanted: string) => [...this.loaded.keys()].find(id => this.answers(id, name, wanted))
    return answering(owner) ?? answering(ANY_OWNER)
  }

  folderOf(id: string): { folder: string; version: string } | undefined {
    const plugin = this.loaded.get(id)?.plugin
    return plugin && { folder: plugin.folder, version: plugin.manifest.version }
  }

  settingsSchema(id: string): Schema | undefined {
    const plugin = this.loaded.get(id)?.plugin ?? readPlugin(this.installed(id).folder)
    return plugin.settings
  }

  process(id: string): PluginProcess {
    const running = this.loaded.get(id)?.process
    if (!running) throw new Problem('unavailable', `${id} is not running.`)
    return running
  }

  hasProcess(id: string): boolean {
    return this.loaded.get(id)?.process !== undefined
  }

  dataFolder(id: string): string {
    return join(this.options.folder, 'data', id)
  }

  async stopAll(): Promise<void> {
    await Promise.all([...this.loaded.keys()].map(id => this.stop(id)))
  }

  private get unpackedFolder(): string {
    return join(this.options.folder, 'core', 'plugins')
  }

  private start(plugin: PluginPackage): void {
    const { id, runsIn } = plugin.manifest
    if (runsIn) return

    this.options.catalog.add(id, plugin.definitions)
    mkdirSync(this.dataFolder(id), { recursive: true })

    const process = processFor(plugin, this.options, problem => this.noteProblem(id, problem))
    this.loaded.set(id, { plugin, process })
    process?.start()
  }

  private async stop(id: string): Promise<void> {
    await this.loaded.get(id)?.process?.stop()
    this.loaded.delete(id)
    this.options.catalog.remove(id)
  }

  private overview(id: string): PluginOverview {
    const installed = this.installed(id)
    return overviewOf(installed, this.isBuiltIn(installed.folder), this.loaded.get(id))
  }

  private installed(id: string) {
    const installed = this.options.store.plugins.get(id)
    if (!installed) throw new Problem('invalid-input', `There is no plugin "${id}".`)
    return installed
  }

  private noteProblem(id: string, problem?: string): void {
    const installed = this.options.store.plugins.get(id)
    if (installed && installed.problem !== problem) this.options.store.plugins.save({ ...installed, problem })
  }

  private deleteUnpacked(folder: string): void {
    if (!this.isBuiltIn(folder)) rmSync(folder, { recursive: true, force: true })
  }

  private isBuiltIn(folder: string): boolean {
    return !folder.startsWith(`${this.unpackedFolder}/`)
  }
}
