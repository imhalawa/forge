import { Plugin, Problem } from '../../../packages/sdk/src'
import { carryingOf } from './carrying'
import { currentDeploy, refresh, storedDeploy } from './deploys'
import { followDeploys } from './jobs'
import { linkChange } from './link'
import { nodeOf } from './node'
import { startDeploy } from './start'
import type { Settings } from './types'

const FOLLOW_SECONDS = 30

const plugin = new Plugin<Settings>('teamcity', '1.1.0')

plugin
  .offer('tree.node@1', async asked => {
    const deploy = await currentDeploy(asked, asked.address)
    return nodeOf(asked.address, deploy)
  })
  .offer('deploy.facts@1', async asked => {
    const { facts, problem } = await currentDeploy(asked, asked.address)
    if (problem) throw new Problem('failed', problem)
    return facts
  })
  .offer('deploy.start@1', async asked => {
    const { address, input, settings } = asked
    const stored = await storedDeploy(asked, address)
    const findCarrying = carryingOf(asked.core, stored?.change)
    const started = await startDeploy(
      settings,
      address,
      input.environment,
      stored?.mergedAt,
      findCarrying,
      fetch,
    )
    await refresh(asked, address)
    return started
  })
  .on('change.changed@1', async (event, context) => {
    if (event.data.state === 'merged' && event.address) await linkChange(context, event.address)
  })
  .every(FOLLOW_SECONDS, followDeploys)
  .start()
