import { FORGE_EVENTS } from '@imhalawa/forge-sdk/version'

import type { PluginOverview } from './plugin'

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
