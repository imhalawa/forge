import type { Asked } from '@imhalawa/forge-sdk'

import { checkOf, type Outcome } from '../domain/metric-check'
import type { Settings } from '../settings'
import { OUTCOMES } from '../store/outcomes'

const TONES: Record<Outcome['outcome'], string> = { 'holds': 'good', 'fails': 'bad', 'no-data': 'attention' }

export const readTreeNode = async (asked: Asked<Settings>) => {
  const found = checkOf(asked)
  if (!found) return undefined

  const last = await asked.core.get<Outcome>(OUTCOMES, found.id)
  const outcome = last?.value.outcome
  return {
    label: found.check.name,
    state: outcome,
    tone: outcome && TONES[outcome],
    url: last?.value.url,
  }
}
