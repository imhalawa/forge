import { Plugin } from '../../../packages/sdk/src'
import { checkRun, treeNode } from './offers'
import type { Settings } from './types'

const plugin = new Plugin<Settings>('datadog', '1.1.0')

plugin
  .offer('read-tree-node', treeNode)
  .offer('run-metric-check', checkRun)
  .start()
