import { FORGE_EVENTS } from '@imhalawa/forge-sdk/version'

import type { PluginOverview } from './plugin'
import type { NodeAction, RowNode } from './tree-node'

export const REVIEW_QUERY = 'read-review'

export const DIFF_QUERY = 'read-diff'

const running = (plugins: PluginOverview[]): PluginOverview[] => plugins.filter(plugin => plugin.state === 'running')

export const unansweredAsks = (plugin: PluginOverview, plugins: PluginOverview[]): string[] => {
  const provided = new Set(
    running(plugins).flatMap(({ manifest }) => [...(manifest?.offers ?? []), ...(manifest?.sends ?? [])]),
  )
  const { asks = [], listensTo = [] } = plugin.manifest ?? {}
  const needs = [...asks, ...listensTo]
  return needs.filter(name => !FORGE_EVENTS.includes(name) && !provided.has(name))
}

const offering = (plugins: PluginOverview[], name: string): string | undefined =>
  running(plugins).find(({ manifest }) => manifest?.offers.includes(name))?.id

export const isOffered = (plugins: PluginOverview[], name: string): boolean =>
  offering(plugins, name) !== undefined

export const reviewerIn = (plugins: PluginOverview[]): string | undefined => {
  const id = offering(plugins, REVIEW_QUERY)
  const reviewer = plugins.find(plugin => plugin.id === id)
  return reviewer?.manifest?.answersForOthers?.[REVIEW_QUERY]?.[0] ?? id
}

export const isReviewable = (address: string, reviewer?: string): boolean => address.startsWith(`${reviewer}:`)

export const folderOf = (address: string): string => address.slice(address.indexOf(':') + 1)

export const reviewActionOf = (node: RowNode, address: string, reviewer?: string): NodeAction | undefined => {
  const hasOwn = node.actions?.some(action => 'open' in action && isReviewable(action.open, reviewer))
  if (hasOwn || !isReviewable(address, reviewer)) return undefined
  return { label: 'Review', icon: 'review', open: address }
}

const ownerOf = (address: string, plugins: PluginOverview[]) => {
  const [id = ''] = address.split(':')
  return { id, plugin: plugins.find(plugin => plugin.id === id) }
}

export const pluginOf = (address: string, plugins: PluginOverview[]): string => {
  const { id, plugin } = ownerOf(address, plugins)
  return plugin?.name ?? id
}

export const pluginIconOf = (address: string, plugins: PluginOverview[]): string | undefined =>
  ownerOf(address, plugins).plugin?.manifest?.icon
