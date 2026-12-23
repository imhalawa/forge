import type { Asked } from '@imhalawa/forge-sdk'

import { explorerUrl, queryMetric } from '../adapters/datadog'
import { DEFAULT_MINUTES, lastMinutes } from '../domain/metric'
import type { Settings } from '../settings'

export const readMetric = async ({ input, settings }: Asked<Settings, { query: string; minutes?: number }>) => {
  const window = lastMinutes(input.minutes ?? DEFAULT_MINUTES)
  const series = await queryMetric(settings, input.query, window)
  return { series, url: explorerUrl(settings.site, input.query, window) }
}
