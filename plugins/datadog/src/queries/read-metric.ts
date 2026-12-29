import type { Asked } from '@imhalawa/forge-sdk'
import { fields, list, number, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { explorerUrl, queryMetric } from '../adapters/datadog'
import { DEFAULT_MINUTES, lastMinutes } from '../domain/metric'
import type { Settings } from '../settings'

const series = fields({ name: text, points: list(fields({ at: number, value: number })) })

export const about = 'Runs a metric query and returns its values for the last N minutes (default 15).'
export const input = fields({ query: text }, { minutes: { ...number, description: 'How many minutes back to read. '
  + 'Default: 15.' } })
export const output = fields({ series: list(series), url: text })
export const timeoutSeconds = 60
export const forAgents = true

type Input = ValueOf<typeof input>

export default async ({ input, settings }: Asked<Settings, Input>) => {
  const window = lastMinutes(input.minutes ?? DEFAULT_MINUTES)
  const series = await queryMetric(settings, input.query, window)
  return { series, url: explorerUrl(settings.site, input.query, window) }
}
