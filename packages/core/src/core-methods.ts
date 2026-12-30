import type { Commit, LinkQuery, NewEvent, NewLink, Request, Write } from '@imhalawa/forge-sdk/core-types'
import type { Parameters } from '@imhalawa/forge-sdk/message'
import { Problem } from '@imhalawa/forge-sdk/problem'
import type { Caller, Core } from './core'
import { CORE_SETTINGS_SCHEMA, readCoreSettings, saveCoreSettings } from './core-settings'
import { FORGE_VERSION } from '@imhalawa/forge-sdk/version'

type Method = (caller: Caller, parameters: any) => unknown
type Place = { plugin?: string; collection: string; key: string }
type Listing = { plugin?: string; collection: string; prefix?: string }

const CORE = 'core'

export class CoreMethods {
  constructor(private readonly core: Core) {}

  private readonly forEveryone: Record<string, Method> = {
    'request': ({ isPage }, request: Request) => this.core.requests.answer(request, isPage),
    'publish': ({ id }, event: NewEvent) => this.core.commit(id, { events: [event] }).eventIds[0],
    'events': (_, { names, after }: { names: string[]; after: number }) => {
      this.core.store.events.checkStillKept(after)
      return this.core.store.events.after(names, after)
    },
    'events.last': () => this.core.store.events.lastId(),
    'events.notices': (_, { names, limit }: { names: string[]; limit: number }) =>
      this.core.store.events.notices(names, limit),
    'link': ({ id }, link: NewLink) => this.core.commit(id, { links: [link] }),
    'unlink': ({ id }, link: NewLink) => this.core.commit(id, { unlinks: [link] }),
    'links': (_, query: LinkQuery) => this.core.store.links.find(query),
    'store.get': (caller, { plugin, collection, key }: Place) =>
      this.core.store.documents.get(this.readerOf(caller, plugin), collection, key),
    'store.list': (caller, { plugin, collection, prefix }: Listing) =>
      this.core.store.documents.list(this.readerOf(caller, plugin), collection, prefix),
    'plugins.list': () => this.core.plugins.all(),
    'themes.list': () => this.core.themes.all(),
    'catalog': (_, { name }: { name?: string }) => this.describeCatalog(name),
  }

  private readonly forPlugins: Record<string, Method> = {
    'connect': ({ id }, introduction: Parameters) => this.connect(id, introduction),
    'subscribe': ({ id }, { names }: { names: string[] }) => this.core.subscriptions.add(id, names),
    'handled': ({ id }, { eventId }: { eventId: number }) => this.core.store.events.setMark(id, eventId),
    'commit': ({ id }, commit: Commit) => this.core.commit(id, commit),
    'store.put': ({ id }, write: Write) => this.write(id, write),
    'store.delete': ({ id }, write: Write) => this.write(id, { ...write, isDelete: true }),
  }

  private readonly forClients: Record<string, Method> = {
    'web.link': (_, { about }: { about?: string }) => this.webLink(about),
    'settings.get': (_, { plugin }: { plugin: string }) => {
      if (plugin === CORE) return this.coreSettings()
      const schema = this.core.plugins.settingsSchema(plugin) ?? {}
      return { schema, values: this.core.settings.view(plugin, schema) }
    },
    'settings.save': (_, { plugin, values }: { plugin: string; values: unknown }) =>
      this.saveSettings(plugin, values),
    'themes.install': (_, { path }: { path: string }) => this.core.themes.install(path),
    'themes.remove': (_, { theme }: { theme: string }) => this.core.themes.remove(theme),
    'plugins.page': (_, { plugin }: { plugin: string }) => this.core.plugins.folderOf(plugin) ?? null,
    'plugins.inspect': (_, { path }: { path: string }) => this.core.plugins.inspect(path),
    'plugins.install': (_, { path }: { path: string }) => this.core.plugins.install(path),
    'plugins.remove': (_, { plugin, isDataDeleted }: { plugin: string; isDataDeleted?: boolean }) =>
      this.core.plugins.remove(plugin, isDataDeleted === true),
    'plugins.switch': (_, { plugin, isOn }: { plugin: string; isOn: boolean }) =>
      this.core.plugins.switch(plugin, isOn),
  }

  async call(caller: Caller, name: string, parameters: Parameters): Promise<unknown> {
    const own = caller.isClient ? this.forClients : this.forPlugins
    const method = this.forEveryone[name] ?? own[name]
    const refusal = `${caller.id} cannot call "${name}": there is no such method for it.`
    if (!method) throw new Problem('invalid-input', refusal)
    return method(caller, parameters)
  }

  private connect(id: string, introduction: Parameters) {
    if (introduction.id !== id) {
      const mismatch = `This process was started as plugin ${id}, but connected as ${introduction.id}.`
      throw new Problem('invalid-input', mismatch)
    }
    const settings = this.core.settings.resolved(id, this.core.plugins.settingsSchema(id))
    this.core.plugins.process(id).connected()
    return {
      version: FORGE_VERSION,
      settings,
      dataFolder: this.core.plugins.dataFolder(id),
    }
  }

  private readerOf(caller: Caller, plugin?: string): string {
    if (!caller.isClient) return caller.id
    if (plugin) return plugin
    throw new Problem('invalid-input', 'Set "plugin" to choose whose documents to read.')
  }

  private write(id: string, write: Write): number | undefined {
    return this.core.commit(id, { writes: [write] }).versions[0]
  }

  private webLink(about?: string): { url: string } {
    const url = this.core.web?.link(about)
    if (!url) throw new Problem('unavailable', 'The web server has not started yet. Try again in a few seconds.')
    return { url }
  }

  private coreSettings() {
    return { schema: CORE_SETTINGS_SCHEMA, values: readCoreSettings(this.core.folder).web }
  }

  private saveSettings(plugin: string, values: unknown): void {
    if (plugin === CORE) return saveCoreSettings(this.core.folder, values)
    const schema = this.core.plugins.settingsSchema(plugin)
    this.core.settings.save(plugin, schema, values)

    if (!this.core.plugins.hasProcess(plugin)) return
    const settings = this.core.settings.resolved(plugin, schema)
    this.core.plugins.process(plugin).tell('settings-changed', { settings })
  }

  private describeCatalog(name?: string) {
    return this.core.catalog.all().filter(definition => name === undefined || definition.name === name)
  }
}
