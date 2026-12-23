import type { PluginOverview } from './plugin'

export const REVIEW_QUERY = 'read-review'

export const DIFF_QUERY = 'read-diff'

const TOLD_BY_FORGE = ['plugin-updated', 'link-added', 'link-removed']

const running = (plugins: PluginOverview[]): PluginOverview[] => plugins.filter(plugin => plugin.state === 'running')

export const unansweredAsks = (plugin: PluginOverview, plugins: PluginOverview[]): string[] => {
  const provided = new Set(
    running(plugins).flatMap(({ manifest }) => [...(manifest?.offers ?? []), ...(manifest?.sends ?? [])]),
  )
  const { asks = [], listensTo = [] } = plugin.manifest ?? {}
  const needs = [...asks, ...listensTo]
  return needs.filter(name => !TOLD_BY_FORGE.includes(name) && !provided.has(name))
}

const offering = (plugins: PluginOverview[], name: string): string | undefined =>
  running(plugins).find(({ manifest }) => manifest?.offers.includes(name))?.id

export const reviewerIn = (plugins: PluginOverview[]): string | undefined => offering(plugins, REVIEW_QUERY)

export const isReviewable = (address: string, reviewer?: string): boolean => address.startsWith(`${reviewer}:`)

export const folderOf = (address: string): string => address.slice(address.indexOf(':') + 1)
