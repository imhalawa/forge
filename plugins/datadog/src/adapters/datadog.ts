import { Problem } from '@imhalawa/forge-sdk'

import type { Series, Window } from '../domain/metric'
import type { Settings } from '../settings'

export type Fetcher = (url: string, options: RequestInit) => Promise<Response>
type GivenSeries = { expression?: string; pointlist?: [number, number | null][] }
type Answer = { error?: string; series?: GivenSeries[] }

const SHOWN_LENGTH = 200
const SITE_PARTS = 2
const MISSING = 'Set "API key" and "Application key" in the Datadog settings.'

const appUrl = (site: string): string => {
  const isBareSite = site.split('.').length === SITE_PARTS
  return isBareSite ? `https://app.${site}` : `https://${site}`
}

const toSeries = ({ expression = '', pointlist = [] }: GivenSeries): Series => ({
  name: expression,
  points: pointlist.flatMap(([at, value]) => (value === null ? [] : [{ at: at / 1000, value }])),
})

export const queryMetric = async (
  settings: Settings,
  query: string,
  { from, to }: Window,
  fetcher: Fetcher = fetch,
): Promise<Series[]> => {
  const { site, apiKey, applicationKey } = settings
  if (!apiKey || !applicationKey) throw new Problem('refused', MISSING)

  const parameters = new URLSearchParams({ from: String(from), to: String(to), query })
  const headers = { 'DD-API-KEY': apiKey, 'DD-APPLICATION-KEY': applicationKey }
  const response = await fetcher(`https://api.${site}/api/v1/query?${parameters}`, { headers })
  const text = await response.text()
  const answer: Answer = response.ok ? JSON.parse(text) : {}

  if (!response.ok || answer.error) {
    const shown = (answer.error ?? text).slice(0, SHOWN_LENGTH)
    throw new Problem('failed', `Datadog returned HTTP ${response.status}: ${shown}`)
  }
  return (answer.series ?? []).map(toSeries)
}

export const explorerUrl = (site: string, query: string, { from, to }: Window): string => {
  const parameters = new URLSearchParams({
    exp_query: query,
    start: String(from * 1000),
    end: String(to * 1000),
    paused: 'true',
  })
  return `${appUrl(site)}/metric/explorer?${parameters}`
}
