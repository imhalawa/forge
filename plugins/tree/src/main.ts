import { Plugin } from '../../../packages/sdk/src'
import type { Settings } from './types'
import { viewTree } from './view'

const plugin = new Plugin<Settings>('tree', '1.0.0')

plugin
  .offer('tree.view@1', ({ address, core, settings }) => viewTree(core, settings, address))
  .start()
