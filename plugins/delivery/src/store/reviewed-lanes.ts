import type { PluginContext } from '@imhalawa/forge-sdk'

import { folderAddress } from '../domain/addresses'
import type { Lane, RunRecord } from '../domain/run'
import type { Settings } from '../settings'
import { updateRun } from './runs'

const REVIEWED: readonly string[] = ['review', 'approved']

export const changeReviewedLane = async (
  { core, settings }: PluginContext<Settings>,
  address: string | undefined,
  state: string,
): Promise<void> => {
  const isReviewed = (lane: Lane): boolean =>
    !!lane.worktree && REVIEWED.includes(lane.state) && folderAddress(settings, lane.worktree) === address

  const documents = await core.list<RunRecord>('runs')
  for (const { key, value } of documents) {
    if (!value.lanes.some(isReviewed)) continue
    await updateRun(core, key, record => ({
      ...record,
      lanes: record.lanes.map(lane => (isReviewed(lane) ? { ...lane, state } : lane)),
    }))
  }
}
