import { Plugin } from '../../../packages/sdk/src'
import type { Settings } from './types'
import { viewTree } from './view'

const WORK_VIEW = 'tree:work'

const plugin = new Plugin<Settings>('tree', '1.1.0')

plugin
  .offer('tree.view@1', ({ address, core, settings }) => viewTree(core, settings, address))
  .offer('view.read@1', ({ address, core, settings }) => {
    if (address !== WORK_VIEW) return undefined
    return viewTree(core, settings)
  })
  .start()
