import { type Asked, Problem } from '@imhalawa/forge-sdk'

import type { Settings } from '../settings'
import { currentDeploy } from '../store/deploys'

export const readDeploy = async (asked: Asked<Settings>) => {
  const { facts, problem } = await currentDeploy(asked, asked.address)
  if (problem) throw new Problem('failed', problem)
  return facts
}
