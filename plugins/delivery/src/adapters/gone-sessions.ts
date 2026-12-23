import type { Core } from '@imhalawa/forge-sdk'

import { partsOf } from '../domain/part'
import type { RunRecord } from '../domain/run'

export const readGoneBuilds = async (core: Core, record: RunRecord): Promise<Set<string>> => {
  const building = partsOf(record).filter(({ lane }) => lane?.state === 'building' && lane.runner?.kind === 'session')
  if (building.length === 0) return new Set()

  const sessions = building.map(({ lane }) => lane!.runner!.id)
  const answers = await core.requestMany<{ state: string }>('read-session', sessions).catch(() => [])
  const gone = new Set(answers.filter(({ value }) => value?.state === 'gone').map(({ address }) => address))
  return new Set(building.filter(({ lane }) => gone.has(lane!.runner!.id)).map(part => part.pr))
}
