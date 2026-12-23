import type { PluginOverview } from './types'

export const REVIEW_CONTRACT = 'review.read@1'

export const DIFF_CONTRACT = 'code.diff@1'

const BUILT_IN = 'core.'

export type ReviewSources = { review: string; code: string }

const running = (plugins: PluginOverview[]): PluginOverview[] => plugins.filter(plugin => plugin.state === 'running')

export const unansweredAsks = (plugin: PluginOverview, plugins: PluginOverview[]): string[] => {
  const provided = new Set(
    running(plugins).flatMap(({ manifest }) => [...(manifest?.offers ?? []), ...(manifest?.sends ?? [])]),
  )
  const asks = plugin.manifest?.asks ?? []
  return asks.filter(contract => !contract.startsWith(BUILT_IN) && !provided.has(contract))
}

const offering = (plugins: PluginOverview[], contract: string): string | undefined =>
  running(plugins).find(({ manifest }) => manifest?.offers.includes(contract))?.id

export const reviewSources = (plugins: PluginOverview[]): ReviewSources | undefined => {
  const review = offering(plugins, REVIEW_CONTRACT)
  const code = offering(plugins, DIFF_CONTRACT)
  return review && code ? { review, code } : undefined
}

export const isReviewable = (address: string, sources?: ReviewSources): boolean =>
  [sources?.review, sources?.code].some(prefix => address.startsWith(`${prefix}:`))

export const folderOf = (address: string): string => address.slice(address.indexOf(':') + 1)

export const addressFor = (plugin: string, address: string): string => `${plugin}:${folderOf(address)}`
