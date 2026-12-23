import { Plugin } from '../../../packages/sdk/src'
import { folderOf, testRecord, testResults, toNode } from './answers'
import { onToolUsed } from './tool-used'
import type { Settings } from './types'

const plugin = new Plugin<Settings>('tests', '1.1.0')

plugin
  .offer('read-tree-node', ({ address, core }) => toNode(core, folderOf(address)))
  .offer('read-test-results', ({ address, core }) => testResults(core, folderOf(address)))
  .offer('record-test-results', ({ input, core, settings }) => testRecord(core, input, settings.outcomes))
  .on('agent-tool-used', onToolUsed)
  .start()
