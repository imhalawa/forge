import type { Asked, PluginContext } from '@imhalawa/forge-sdk'

import { queryWithAgent } from '../adapters/datadog-by-agent'
import { type Fetcher, queryWithToken } from '../adapters/datadog-by-key'
import { explorerUrl } from '../adapters/datadog-links'
import { checkOf, judge, type MetricCheck, type Outcome, type Window } from '../domain/metric-check'
import type { Settings } from '../settings'
import { OUTCOMES } from '../store/outcomes'

const DEFAULT_MINUTES = 15

export const runMetricCheck = async (asked: Asked<Settings, { minutes?: number }>) => {
  const found = checkOf(asked)
  if (!found) return undefined

  const outcome = await runCheck(asked, found.check, asked.input.minutes)
  await asked.core.put(OUTCOMES, found.id, outcome)
  return outcome
}

export const runCheck = async (
  { core, settings }: PluginContext<Settings>,
  check: MetricCheck,
  minutes = check.minutes ?? DEFAULT_MINUTES,
  fetcher: Fetcher = fetch,
): Promise<Outcome> => {
  const to = Math.floor(Date.now() / 1000)
  const window: Window = { from: to - minutes * 60, to }

  const values = settings.source === 'agent'
    ? await queryWithAgent(core, settings, check.query, window)
    : await queryWithToken(settings, check.query, window, fetcher)

  const url = explorerUrl(settings.site, check.query, window)
  return { ...judge(check, values), url }
}
