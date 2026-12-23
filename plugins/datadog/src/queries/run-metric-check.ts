import type { InputOf } from '@imhalawa/forge-catalog'
import type { Asked } from '@imhalawa/forge-sdk'

import { explorerUrl, type Fetcher, queryMetric } from '../adapters/datadog'
import { DEFAULT_MINUTES, lastMinutes } from '../domain/metric'
import { checkOf, judge, type MetricCheck, type Outcome } from '../domain/metric-check'
import type { Settings } from '../settings'
import { OUTCOMES } from '../store/outcomes'

export const forAgents = true

export default async (asked: Asked<Settings, InputOf<'run-metric-check'>>) => {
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
