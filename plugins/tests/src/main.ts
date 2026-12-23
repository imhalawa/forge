import { Plugin } from '../../../packages/sdk/src'
import { folderOf, testRecord, testResults, toNode } from './answers'
import { onToolUsed } from './tool-used'
import type { Settings } from './types'

const plugin = new Plugin<Settings>('tests', '1.0.0')

plugin
  .offer('tree.node@1', ({ address, core }) => toNode(core, folderOf(address)))
  .offer('test.results@1', ({ address, core }) => testResults(core, folderOf(address)))
  .offer('test.record@1', ({ input, core, settings }) => testRecord(core, input, settings.outcomes))
  .on('agent.tool-used@1', onToolUsed)
  .start()
