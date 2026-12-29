import type { Container, View } from '@imhalawa/forge-sdk/contributes'
import type { NodeAction } from '@imhalawa/forge-sdk/work/tree-node'

import type { Added, Contributions } from './contributions'
import type { PluginOverview } from './plugin'

export type Served = { url?: string; styleUrl?: string; isGone?: boolean }

type Files = Pick<View, 'module' | 'style'>

export const servedOf = ({ id, version, built }: PluginOverview, { module, style }: Files): Served => {
  const urlOf = (file: string) => `/plugins/${id}/${version}/${file.slice(file.lastIndexOf('/') + 1)}?v=${built}`
  return { ...(module && { url: urlOf(module) }), ...(style && { styleUrl: urlOf(style) }) }
}

export type PageView = { view: Added<View>; address?: string; item?: string }

const isGoneHome = ({ route, isGone }: View & Served): boolean => route === 'home' && isGone === true

export const homeIn = (views: Added<View & Served>[]) =>
  views.find(view => view.where === 'page' && view.route === 'home' && !view.isGone)

export const fallbackHash = (current: string, isRead: boolean, hasHome: boolean, lead?: string) => {
  if (current !== 'home' || !isRead) return undefined
  return hasHome ? '#/home' : lead ?? '#/plugins'
}

export const leadView = (ribbon: { page?: string }[], views: Added<View>[]): Added<View> | undefined =>
  ribbon.map(item => views.find(view => view.key === item.page)).find(view => view !== undefined)

export const ribbonHash = (view: Added<View> | undefined, key: string, pages: { hash: string }[]): string => {
  const base = view?.route ? `#/${view.route}` : view ? `#/view/${view.key}` : `#/view/${encodeURIComponent(key)}`
  return pages.findLast(page => page.hash.startsWith(`${base}/`))?.hash ?? base
}

export const viewAt = (views: Added<View>[], page: string, name?: string, item?: string): PageView | undefined => {
  const pages = views.filter(view => view.where === 'page' && view.module && !isGoneHome(view))
  const view = pages.find(one => (page === 'view' ? one.key === name : one.route === page))
  return view && { view, ...(page === 'view' ? { address: item } : { address: name, item }) }
}

const isOpening = ({ opens }: Added<View>, address: string): boolean =>
  opens?.some(prefix => address.startsWith(prefix)) ?? false

export const openers = (views: Added<View>[], address: string): Added<View>[] =>
  views.filter(view => view.where === 'page' && isOpening(view, address))

export const paneOpeners = (views: Added<View>[], containers: Added<Container>[], address: string): Added<View>[] => {
  const isRight = (key?: string) => containers.some(one => one.key === key && one.where === 'right')
  return views.filter(view => isRight(view.in) && isOpening(view, address))
}

export const hashOf = (view: Added<View>, address: string): string => {
  const route = view.route ?? `view/${view.key}`
  return `#/${route}/${encodeURIComponent(address)}`
}

export const rowActions = (actions: NodeAction[], address: string, views: Added<View>[]): NodeAction[] => {
  if (actions.some(action => 'open' in action && action.open === address)) return actions
  const added = openers(views, address).map(view => ({ label: view.title, icon: view.icon, open: address }))
  return [...added, ...actions]
}

export const titleKey = (view: string, address?: string): string => `${view}\n${address ?? ''}`

export type Unload = 'keep' | 'ask' | 'drop'

export const unloadOf = (loadedUrl: string, views: Added<View & Served>[], hasUnsaved: boolean): Unload => {
  if (views.some(view => view.url === loadedUrl)) return 'keep'
  return hasUnsaved ? 'ask' : 'drop'
}

export const heldViews = (left: Added<View & Served>[], views: Added<View & Served>[]): Added<View & Served>[] =>
  left.filter(one => !views.some(view => view.key === one.key))
    .map(one => ({ ...one, url: undefined, opens: undefined, isGone: true }))

export const keptFor = (plugins: string[], shown: Contributions, next: Contributions): Contributions => {
  const isKept = ({ plugin }: { plugin: string }) => plugins.includes(plugin)
  const others = <Item extends { plugin: string }>(items: Item[]) => items.filter(item => !isKept(item))
  return {
    ...next,
    views: [...others(next.views), ...shown.views.filter(isKept).map(view => ({ ...view, opens: undefined }))],
    containers: [...others(next.containers), ...shown.containers.filter(isKept)],
    widgets: [...others(next.widgets), ...shown.widgets.filter(isKept)],
  }
}
