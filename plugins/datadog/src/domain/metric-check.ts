import type { Asked } from '@imhalawa/forge-sdk'

import type { Settings } from '../settings'

export type MetricCheck = {
  name: string
  query: string
  limit: number
  compare: 'below' | 'above'
  minutes?: number
}

export type Outcome = {
  outcome: 'holds' | 'fails' | 'no-data'
  value?: number
  limit: number
  url?: string
}

export type Window = {
  from: number
  to: number
}

const PREFIX = 'datadog:'

export const checkOf = ({ address, settings }: Asked<Settings>) => {
  const id = address.slice(PREFIX.length)
  return Object.hasOwn(settings.checks, id) ? { id, check: settings.checks[id]! } : undefined
}

export const judge = ({ compare, limit }: MetricCheck, values: number[]): Outcome => {
  if (values.length === 0) return { outcome: 'no-data', limit }

  const isBelow = compare === 'below'
  const worst = values.reduce((kept, value) => (isBelow ? Math.max(kept, value) : Math.min(kept, value)))
  const isHolding = isBelow ? worst < limit : worst > limit
  return { outcome: isHolding ? 'holds' : 'fails', value: worst, limit }
}
