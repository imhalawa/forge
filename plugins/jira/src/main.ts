import { Plugin } from '@imhalawa/forge-sdk'
import { treeNode, workCreate, workFind, workItem, workMove, workStatuses, workUpdate } from './offers'
import { refresh } from './refresh'
import type { Settings } from './types'

const REFRESH_SECONDS = 60

const plugin = new Plugin<Settings>()

plugin
  .offer('read-tree-node', treeNode)
  .offer('read-ticket', workItem)
  .offer('find-tickets', workFind)
  .offer('list-ticket-statuses', workStatuses)
  .offer('create-ticket', workCreate)
  .offer('update-ticket', workUpdate)
  .offer('move-ticket', workMove)
  .every(REFRESH_SECONDS, refresh)
  .start()
