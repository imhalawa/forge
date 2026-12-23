import type { PluginContext } from '../../../packages/sdk/src'
import { judge } from './judge'
import { queryWithAgent } from './query-agent'
import { queryWithToken, type Fetcher } from './query-token'
import type { Check, Outcome, Settings, Window } from './types'
import { explorerUrl } from './url'

const DEFAULT_MINUTES = 15

export const runCheck = async (
  { core, settings }: PluginContext<Settings>,
  check: Check,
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
