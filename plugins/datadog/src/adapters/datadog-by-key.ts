import { Problem } from '@imhalawa/forge-sdk'

import type { Window } from '../domain/metric-check'
import type { Settings } from '../settings'

export type Fetcher = (url: string, options: RequestInit) => Promise<Response>
type Series = { pointlist?: [number, number | null][] }
type Answer = { status?: string; error?: string; series?: Series[] }

const SHOWN_LENGTH = 200
const MISSING = 'Datadog needs the settings "apiKey" and "applicationKey".'

export const queryWithToken = async (
  settings: Settings,
  query: string,
  { from, to }: Window,
  fetcher: Fetcher,
): Promise<number[]> => {
  const { site, apiKey, applicationKey } = settings
  if (!apiKey || !applicationKey) throw new Problem('refused', MISSING)

  const parameters = new URLSearchParams({ from: String(from), to: String(to), query })
  const headers = { 'DD-API-KEY': apiKey, 'DD-APPLICATION-KEY': applicationKey }
  const response = await fetcher(`https://api.${site}/api/v1/query?${parameters}`, { headers })
  const text = await response.text()
  const answer: Answer = response.ok ? JSON.parse(text) : {}

  if (!response.ok || answer.error) {
    const shown = (answer.error ?? text).slice(0, SHOWN_LENGTH)
    throw new Problem('failed', `Datadog answered ${response.status}: ${shown}`)
  }
  const points = (answer.series ?? []).flatMap(series => series.pointlist ?? [])
  return points.flatMap(([, value]) => (value === null ? [] : [value]))
}
