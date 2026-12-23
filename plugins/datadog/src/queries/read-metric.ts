import type { InputOf } from '@imhalawa/forge-catalog'
import type { Asked } from '@imhalawa/forge-sdk'

import { explorerUrl, queryMetric } from '../adapters/datadog'
import { DEFAULT_MINUTES, lastMinutes } from '../domain/metric'
import type { Settings } from '../settings'

export const forAgents = true

export default async ({ input, settings }: Asked<Settings, InputOf<'read-metric'>>) => {
  const window = lastMinutes(input.minutes ?? DEFAULT_MINUTES)
  const series = await queryMetric(settings, input.query, window)
  return { series, url: explorerUrl(settings.site, input.query, window) }
}
