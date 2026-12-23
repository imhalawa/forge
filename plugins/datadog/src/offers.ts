import type { Asked } from '../../../packages/sdk/src'
import { runCheck } from './run-check'
import type { Outcome, Settings } from './types'

const PREFIX = 'datadog:'
const COLLECTION = 'outcomes'
const TONES: Record<Outcome['outcome'], string> = { 'holds': 'good', 'fails': 'bad', 'no-data': 'attention' }

const checkOf = ({ address, settings }: Asked<Settings>) => {
  const id = address.slice(PREFIX.length)
  return Object.hasOwn(settings.checks, id) ? { id, check: settings.checks[id]! } : undefined
}

export const checkRun = async (asked: Asked<Settings, { minutes?: number }>) => {
  const found = checkOf(asked)
  if (!found) return undefined

  const outcome = await runCheck(asked, found.check, asked.input.minutes)
  await asked.core.put(COLLECTION, found.id, outcome)
  return outcome
}

export const treeNode = async (asked: Asked<Settings>) => {
  const found = checkOf(asked)
  if (!found) return undefined

  const last = await asked.core.get<Outcome>(COLLECTION, found.id)
  const outcome = last?.value.outcome
  return {
    label: found.check.name,
    state: outcome,
    tone: outcome && TONES[outcome],
    url: last?.value.url,
  }
}
