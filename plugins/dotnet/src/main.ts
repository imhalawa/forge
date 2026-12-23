import { Plugin } from '@imhalawa/forge-sdk'

import { readCodingRules } from './contracts/read-coding-rules'
import type { Settings } from './settings'

const plugin = new Plugin<Settings>()

plugin
  .offer('read-coding-rules', readCodingRules)
  .start()
