import type { Asked } from '@imhalawa/forge-sdk'
import { fields, number, oneOf, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { explorerUrl, type Fetcher, queryMetric } from '../adapters/datadog'
import { DEFAULT_MINUTES, lastMinutes } from '../domain/metric'
import { checkOf, judge, type MetricCheck, type Outcome } from '../domain/metric-check'
import type { Settings } from '../settings'
import { OUTCOMES } from '../store/outcomes'

export const about = 'Runs a saved metric check over the last N minutes.'
export const input = fields({}, { minutes: { ...number, description: 'How many minutes back to check. Default: the '
  + 'minutes of the check.' } })
export const output = fields(
  { outcome: oneOf('holds', 'fails', 'no-data') },
  { value: number, limit: number, url: text },
)
export const timeoutSeconds = 120
export const forAgents = true

type Input = ValueOf<typeof input>

export default async (asked: Asked<Settings, Input>) => {
  const found = checkOf(asked)
  if (!found) return undefined

  const outcome = await runCheck(asked.settings, found.check, asked.input.minutes)
  await asked.core.put(OUTCOMES, found.id, outcome)
  return outcome
}

export const runCheck = async (
  settings: Settings,
  check: MetricCheck,
  minutes = check.minutes ?? DEFAULT_MINUTES,
  fetcher?: Fetcher,
): Promise<Outcome> => {
  const window = lastMinutes(minutes)
  const series = await queryMetric(settings, check.query, window, fetcher)
  const values = series.flatMap(({ points }) => points.map(point => point.value))
  return { ...judge(check, values), url: explorerUrl(settings.site, check.query, window) }
}
