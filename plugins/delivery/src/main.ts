import { Plugin } from '@imhalawa/forge-sdk'

import { answerQuestion } from './contracts/answer-question'
import { changeRun } from './contracts/change-run'
import { listNextActions } from './contracts/list-next-actions'
import { readRun } from './contracts/read-run'
import { readTreeNode } from './contracts/read-tree-node'
import { readTreeRows } from './contracts/read-tree-rows'
import { refreshRuns } from './jobs/refresh-runs'
import type { Settings } from './settings'

const REFRESH_SECONDS = 15

const plugin = new Plugin<Settings>()

plugin
  .offer('read-tree-node', readTreeNode)
  .offer('read-tree-rows', readTreeRows)
  .offer('read-run', readRun)
  .offer('list-next-actions', listNextActions)
  .offer('change-run', changeRun)
  .offer('answer-question', answerQuestion)
  .every(REFRESH_SECONDS, ({ core, settings }) => refreshRuns(core, settings))
  .start()
