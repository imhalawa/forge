import type { PluginOverview } from './plugin'

export const REVIEW_CONTRACT = 'read-review'

export const DIFF_CONTRACT = 'read-diff'

const TOLD_BY_FORGE = ['plugin-updated', 'link-added', 'link-removed']

const running = (plugins: PluginOverview[]): PluginOverview[] => plugins.filter(plugin => plugin.state === 'running')

export const unansweredAsks = (plugin: PluginOverview, plugins: PluginOverview[]): string[] => {
  const provided = new Set(
    running(plugins).flatMap(({ manifest }) => [...(manifest?.offers ?? []), ...(manifest?.sends ?? [])]),
  )
  const { asks = [], listensTo = [] } = plugin.manifest ?? {}
  const needs = [...asks, ...listensTo]
  return needs.filter(contract => !TOLD_BY_FORGE.includes(contract) && !provided.has(contract))
}

const offering = (plugins: PluginOverview[], contract: string): string | undefined =>
  running(plugins).find(({ manifest }) => manifest?.offers.includes(contract))?.id

export const reviewerIn = (plugins: PluginOverview[]): string | undefined => offering(plugins, REVIEW_CONTRACT)

export const isReviewable = (address: string, reviewer?: string): boolean => address.startsWith(`${reviewer}:`)

export const folderOf = (address: string): string => address.slice(address.indexOf(':') + 1)
