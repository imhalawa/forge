import type {
  Container, Contributes, Empty, Iconed, NewWorkEntry, QuickAction, RibbonItem, Search, Status, Theme, View, Widget,
} from '@imhalawa/forge-sdk/contributes'

import type { ActiveWork } from './active'
import { type Served, servedOf } from './module-views'
import type { Place, Route } from './place'
import type { PluginOverview } from './plugin'

export type Added<Item> = Item & { plugin: string; pluginName: string; key: string }

export type Contributions = {
  ribbon: Added<RibbonItem>[]
  containers: Added<Container>[]
  views: Added<View & Served>[]
  widgets: Added<Widget & Served>[]
  empty: Added<Empty>[]
  quickActions: Added<QuickAction>[]
  topActions: Added<Iconed>[]
  status: Added<Status>[]
  newWork: Added<NewWorkEntry>[]
  needsYou: Added<{ query: string }>[]
  search: Added<Search>[]
  themes: Added<Theme>[]
  announce: string[]
}

export const PAGE_WORDS = ['plugins', 'open']

type Owner = { id: string; name: string; offers: string[]; contributes: Contributes }

const runningOwners = (plugins: PluginOverview[]): Owner[] => {
  const running = plugins.filter(plugin => plugin.state === 'running' && plugin.manifest?.contributes)
  const owners = running.map(({ id, name, manifest }) =>
    ({ id, name, offers: manifest!.offers, contributes: manifest!.contributes! }))
  return owners.sort((one, other) => one.name.localeCompare(other.name))
}

const qualified = (plugin: string, reference: string | undefined): string | undefined => {
  if (reference === undefined || reference.includes(':')) return reference
  return `${plugin}:${reference}`
}

type Entry = { id?: string; order?: number }

const orderOf = (item: object): number => (item as Entry).order ?? Number.MAX_SAFE_INTEGER

const gathered = <Item extends object>(
  owners: Owner[],
  itemsOf: (contributes: Contributes) => Item[] | undefined,
  qualify: (item: Item, plugin: string) => Partial<Item> = () => ({}),
): Added<Item>[] => {
  const all = owners.flatMap(({ id: plugin, name: pluginName, contributes }) =>
    (itemsOf(contributes) ?? []).map((item, index) => {
      const key = `${plugin}:${(item as Entry).id ?? index}`
      return { ...item, ...qualify(item, plugin), plugin, pluginName, key }
    }))
  return all.sort((one, other) => orderOf(one) - orderOf(other))
}

const asQuery = (query: string | undefined) => (query ? [{ query }] : [])

const providedBy = (owners: Owner[]) => {
  const offered = new Map(owners.map(({ id, offers }) => [id, offers]))
  return <Item extends object>(item: Item, plugin: string): Item => {
    const { command } = item as { command?: string }
    return command && offered.get(plugin)?.includes(command) ? { ...item, provider: plugin } : item
  }
}

export const contributionsOf = (plugins: PluginOverview[]): Contributions => {
  const owners = runningOwners(plugins)
  const provided = providedBy(owners)
  return {
    ribbon: gathered(owners, ({ ribbon }) => ribbon, (item, plugin) => ({
      left: qualified(plugin, item.left),
      page: qualified(plugin, item.page),
    })),
    containers: gathered(owners, ({ containers }) => containers),
    views: gathered(owners, ({ views }) => views, (view, plugin) => ({
      ...servedOf(plugins.find(one => one.id === plugin)!, view),
      in: qualified(plugin, view.in),
      pages: view.pages?.map(page => (PAGE_WORDS.includes(page) ? page : qualified(plugin, page)!)),
      actions: view.actions?.map(action => provided(action, plugin)),
      menu: view.menu?.map(entry => provided(entry, plugin)),
    })),
    widgets: gathered<Widget & Served>(owners, ({ widgets }) => widgets, (widget, plugin) =>
      servedOf(plugins.find(one => one.id === plugin)!, widget)),
    empty: gathered(owners, ({ empty }) => empty, (entry, plugin) => ({
      view: qualified(plugin, entry.view),
      actions: entry.actions?.map(action => provided(action, plugin)),
    })),
    quickActions: gathered(owners, ({ quickActions }) => quickActions, (action, plugin) => ({
      ...provided(action, plugin),
      container: qualified(plugin, action.container),
    })),
    topActions: gathered(owners, ({ topActions }) => topActions, provided),
    status: gathered(owners, ({ status }) => status, (item, plugin) => ({ view: qualified(plugin, item.view) })),
    newWork: gathered(owners, ({ newWork }) => newWork),
    needsYou: gathered(owners, ({ needsYou }) => asQuery(needsYou)),
    search: gathered(owners, ({ search }) => (search ? [search] : [])),
    themes: gathered(owners, ({ themes }) => themes),
    announce: [...new Set(owners.flatMap(({ contributes }) => contributes.announce ?? []))],
  }
}

export const activeAddressOf = ({ page, item }: Route, { view, address }: Place, active?: ActiveWork) => {
  if (view) return active?.address ?? address
  return page === 'view' ? item : undefined
}
