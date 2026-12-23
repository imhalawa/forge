import { Plugin } from '../../../packages/sdk/src'
import { treeNode, workCreate, workFind, workItem, workMove, workStatuses, workUpdate } from './offers'
import { refresh } from './refresh'
import type { Settings } from './types'

const REFRESH_SECONDS = 60

const plugin = new Plugin<Settings>('jira', '1.1.0')

plugin
  .offer('tree.node@1', treeNode)
  .offer('work.item@1', workItem)
  .offer('work.find@1', workFind)
  .offer('work.statuses@1', workStatuses)
  .offer('work.create@1', workCreate)
  .offer('work.update@1', workUpdate)
  .offer('work.move@1', workMove)
  .every(REFRESH_SECONDS, refresh)
  .start()
