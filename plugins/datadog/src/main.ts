import { Plugin } from '../../../packages/sdk/src'
import { checkRun, treeNode } from './offers'
import type { Settings } from './types'

const plugin = new Plugin<Settings>('datadog', '1.1.0')

plugin
  .offer('tree.node@1', treeNode)
  .offer('check.run@1', checkRun)
  .start()
