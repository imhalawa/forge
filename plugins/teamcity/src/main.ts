import { Plugin } from '@imhalawa/forge-sdk'

import { readDeploy } from './contracts/read-deploy'
import { readTreeNode } from './contracts/read-tree-node'
import { startDeploy } from './contracts/start-deploy'
import { followDeploys } from './jobs/follow-deploys'
import { linkMergedChange } from './jobs/link-merged-change'
import type { Settings } from './settings'

const FOLLOW_SECONDS = 30

const plugin = new Plugin<Settings>()

plugin
  .offer('read-tree-node', readTreeNode)
  .offer('read-deploy', readDeploy)
  .offer('start-deploy', startDeploy)
  .on('change-updated', linkMergedChange)
  .every(FOLLOW_SECONDS, followDeploys)
  .start()
