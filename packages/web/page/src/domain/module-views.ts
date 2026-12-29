import type { View } from '@imhalawa/forge-sdk/contributes'

import type { PluginOverview } from './plugin'

export type Served = { url?: string; styleUrl?: string }

export const servedOf = ({ id, version, built }: PluginOverview, { module, style }: View): Served => {
  const urlOf = (file: string) => `/plugins/${id}/${version}/${file.slice(file.lastIndexOf('/') + 1)}?v=${built}`
  return { ...(module && { url: urlOf(module) }), ...(style && { styleUrl: urlOf(style) }) }
}
