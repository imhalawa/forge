import type { PluginContext } from '@imhalawa/forge-sdk'

import { readFacts } from '../adapters/change-facts'
import { readDeploys } from '../adapters/part-deploys'
import { changeAddress } from '../domain/addresses'
import { deployProgress } from '../domain/deploy-progress'
import { followedLane } from '../domain/followed-part'
import type { Lane, RunRecord } from '../domain/run'
import type { Settings } from '../settings'
import { updateRun } from './runs'

type Context = PluginContext<Settings>

const followChanges = async ({ core, settings }: Context, key: string, record: RunRecord): Promise<void> => {
  const facts = await readFacts(core, record, settings)
  if (facts.size === 0) return
  await updateRun(core, key, current => ({
    ...current,
    lanes: current.lanes.map(lane => followedLane(lane, facts.get(lane.prUrl ?? ''))),
  }))
}

const followDeploys = async ({ core, settings }: Context, key: string): Promise<void> => {
  const document = await core.get<RunRecord>('runs', key)
  if (!document) return

  const deploys = await readDeploys(core, document.value, settings)
  if (deploys.size === 0) return
  await updateRun(core, key, current => {
    const progress = deployProgress(current, deploys, settings)
    return { ...current, deploy: { ...current.deploy, ...progress } }
  })
}

export const followRun = async (context: Context, key: string, record: RunRecord): Promise<void> => {
  await followChanges(context, key, record)
  await followDeploys(context, key)
}

export const followRunsWith = async (context: Context, changes: string[]): Promise<void> => {
  const { core, settings } = context
  const isTold = ({ prUrl }: Lane): boolean => changes.includes(changeAddress(settings, prUrl) ?? '')

  const documents = await core.list<RunRecord>('runs')
  const told = documents.filter(({ value }) => value.lanes.some(isTold))
  for (const { key, value } of told) await followRun(context, key, value)
}
