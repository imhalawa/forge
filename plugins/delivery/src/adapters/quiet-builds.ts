import type { Core } from '@imhalawa/forge-sdk'

import { partsOf } from '../domain/part'
import type { Look } from '../domain/part-look'
import type { RunRecord } from '../domain/run'

const QUIET: Record<string, string> = {
  idle: 'Builder is idle',
  waiting: 'Builder needs you',
  gone: 'Builder has stopped',
}

export const readQuietBuilds = async (core: Core, record: RunRecord): Promise<Map<string, Look>> => {
  const building = partsOf(record).filter(({ lane }) => lane?.state === 'building' && lane.runner?.kind === 'session')
  if (building.length === 0) return new Map()

  const sessions = building.map(({ lane }) => lane!.runner!.id)
  const answers = await core.requestMany<{ state: string }>('read-session', sessions).catch(() => [])
  const states = new Map(answers.map(({ address, value }) => [address, QUIET[value?.state ?? '']]))

  return new Map(building.flatMap(({ pr, lane }) => {
    const state = states.get(lane!.runner!.id)
    return state ? [[pr, { state, icon: 'you', tone: 'attention' as const }]] : []
  }))
}
