import { Plugin } from '@imhalawa/forge-sdk'
import { checkRun, treeNode } from './offers'
import type { Settings } from './types'

const plugin = new Plugin<Settings>()

plugin
  .offer('read-tree-node', treeNode)
  .offer('run-metric-check', checkRun)
  .start()
