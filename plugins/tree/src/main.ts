import { Plugin } from '@imhalawa/forge-sdk'

import { readTree } from './contracts/read-tree'
import { readView } from './contracts/read-view'
import type { Settings } from './settings'

const plugin = new Plugin<Settings>()

plugin
  .offer('read-tree', readTree)
  .offer('read-view', readView)
  .start()
