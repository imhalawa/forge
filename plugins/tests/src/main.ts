import { Plugin } from '@imhalawa/forge-sdk'

import { readTestResults } from './contracts/read-test-results'
import { readTreeNode } from './contracts/read-tree-node'
import { recordTestResults } from './contracts/record-test-results'
import { recordAgentTestRun } from './jobs/record-agent-test-run'
import type { Settings } from './settings'

const plugin = new Plugin<Settings>()

plugin
  .offer('read-tree-node', readTreeNode)
  .offer('read-test-results', readTestResults)
  .offer('record-test-results', recordTestResults)
  .on('agent-tool-used', recordAgentTestRun)
  .start()
