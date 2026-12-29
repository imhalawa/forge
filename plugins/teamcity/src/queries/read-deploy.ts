import { type Asked, Problem } from '@imhalawa/forge-sdk'
import { fields, list, text } from '@imhalawa/forge-sdk/shapes'

import { state } from '../domain/shapes'
import type { Settings } from '../settings'
import { currentDeploy } from '../store/deploys'

const step = fields({ environment: text, state }, { number: text, at: text, url: text, note: text })

export const about = 'The deploy state of one commit in each environment.'
export const output = fields({ track: text, steps: list(step) }, { commit: text, repository: text, url: text })
export const timeoutSeconds = 30
export const forAgents = true

export default async (asked: Asked<Settings>) => {
  const { facts, problem } = await currentDeploy(asked, asked.address)
  if (problem) throw new Problem('failed', problem)
  return facts
}
