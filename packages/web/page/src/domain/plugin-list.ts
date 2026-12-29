import type { PluginOverview } from './plugin'

export type ShownState = PluginOverview['state'] | 'off'

export const FORGE_ID = 'core'

export const pluginHash = (id: string): string => `#/plugins/${encodeURIComponent(id)}`

export const selectedPlugin = (plugins: PluginOverview[], id?: string): PluginOverview | undefined =>
  plugins.find(plugin => plugin.id === id) ?? plugins[0]

export const shownState = ({ isOn, state }: PluginOverview): ShownState => {
  if (state === 'elsewhere' || isOn) return state
  return 'off'
}

export const partsShown = (isNarrow: boolean, selected?: string) =>
  ({ isListShown: isNarrow && !selected, isCardShown: !isNarrow || !!selected })
