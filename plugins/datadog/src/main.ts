import { Plugin } from '@imhalawa/forge-sdk'

import { readMetric } from './contracts/read-metric'
import { readTreeNode } from './contracts/read-tree-node'
import { runMetricCheck } from './contracts/run-metric-check'
import type { Settings } from './settings'

const plugin = new Plugin<Settings>()

plugin
  .offer('read-tree-node', readTreeNode)
  .offer('read-metric', readMetric)
  .offer('run-metric-check', runMetricCheck)
  .start()
