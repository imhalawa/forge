import type { Asked } from '@imhalawa/forge-sdk'
import { fields, text } from '@imhalawa/forge-sdk/shapes'

import { checkOf, type Outcome } from '../domain/metric-check'
import type { Settings } from '../settings'
import { OUTCOMES } from '../store/outcomes'

export const about = 'How a metric check looks in the tree.'
export const output = fields({ label: text }, { state: text, tone: text, url: text })

const TONES: Record<Outcome['outcome'], string> = { 'holds': 'good', 'fails': 'bad', 'no-data': 'attention' }
const LABELS: Record<Outcome['outcome'], string> = { 'holds': 'Passed', 'fails': 'Failed', 'no-data': 'No data' }

export default async (asked: Asked<Settings>) => {
  const found = checkOf(asked)
  if (!found) return undefined

  const last = await asked.core.get<Outcome>(OUTCOMES, found.id)
  const outcome = last?.value.outcome
  return {
    label: found.check.name,
    state: outcome && LABELS[outcome],
    tone: outcome && TONES[outcome],
    url: last?.value.url,
  }
}
