import { join } from 'node:path'

import type { Commit, CoreEvent, NewEvent } from '@imhalawa/forge-sdk/core-types'
import type { Parameters } from '@imhalawa/forge-sdk/message'
import { Catalog } from './catalog'
import { CoreMethods } from './core-methods'
import { readCoreSettings } from './core-settings'
import { pluginEnvironment } from './plugins/environment'
import { PluginHost } from './plugins/plugin-host'
import { PluginSettings } from './plugins/plugin-settings'
import type { ProcessState } from './plugins/plugin-process'
import { Secrets } from './plugins/secrets'
import { Requests } from './requests'
import { Store } from './store/store'
import { Subscriptions } from './subscriptions'
import { ThemeHost } from './themes/theme-host'
import type { WebProcess } from './web-process'

const CORE = 'core'
const PLUGIN_CHANGED = 'plugin-updated'
const THEME_CHANGED = 'theme-updated'
const DAY_MILLISECONDS = 24 * 60 * 60 * 1000

export class Core {
  readonly store: Store
  readonly catalog = new Catalog()
  readonly plugins: PluginHost
  readonly themes: ThemeHost
  readonly requests: Requests
  readonly settings: PluginSettings
  readonly subscriptions: Subscriptions
  web?: WebProcess
  private readonly methods: CoreMethods
  private readonly cleaning: Timer

  constructor(readonly folder: string, socket: string, shippedThemes?: string) {
    const coreSettings = readCoreSettings(folder)
    this.store = new Store(folder)
    this.settings = new PluginSettings(folder, new Secrets(coreSettings.secretSources))

    this.plugins = new PluginHost({
      folder,
      environment: pluginEnvironment(folder, socket),
      store: this.store,
      catalog: this.catalog,
      handle: (plugin, method, parameters) => this.call({ id: plugin, isClient: false }, method, parameters),
      changed: (plugin, state) => this.pluginChanged(plugin, state),
    })
    this.themes = new ThemeHost({
      added: join(folder, 'core', 'themes'),
      shipped: shippedThemes,
      changed: theme => this.announce(THEME_CHANGED, { theme }),
    })
    this.subscriptions = new Subscriptions(this.store.events, (plugin, event) =>
      this.plugins.process(plugin).tell('event', event),
    )
    this.requests = new Requests({
      plugins: this.plugins,
      catalog: this.catalog,
      commands: this.store.commands,
      chosenProvider: name => coreSettings.providers[name],
    })
    this.methods = new CoreMethods(this)
    this.store.forgetOld()
    this.cleaning = setInterval(() => this.store.forgetOld(), DAY_MILLISECONDS)
  }

  async call(caller: Caller, method: string, parameters: Parameters): Promise<unknown> {
    return this.methods.call(caller, method, parameters)
  }

  follow(names: string[], listener: (event: CoreEvent) => void): () => void {
    return this.subscriptions.follow(names, listener)
  }

  commit(by: string, commit: Commit) {
    const events = (commit.events ?? []).map(event => this.checked(by, event))
    const result = this.store.commit(by, { ...commit, events })
    this.subscriptions.deliver()
    return result
  }

  async stop(): Promise<void> {
    clearInterval(this.cleaning)
    await this.plugins.stopAll()
    this.store.close()
  }

  private checked(sender: string, event: NewEvent): NewEvent {
    const data = this.catalog.checkedEvent(sender, event.name, event.data)
    return { ...event, data }
  }

  private pluginChanged(plugin: string, state: ProcessState): void {
    if (state !== 'running') this.subscriptions.remove(plugin)
    this.announce(PLUGIN_CHANGED, { plugin, state })
  }

  private announce(name: string, data: Parameters): void {
    this.store.commit(CORE, { events: [{ name, data }] })
    this.subscriptions.deliver()
  }
}

export type Caller = {
  id: string
  isClient: boolean
  isPage?: boolean
}
