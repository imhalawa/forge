import { Plugin } from '../../../packages/sdk/src'
import { answerNext, answerNode, answerRows, answerRun } from './answers'
import { answerQuestion, changeRun, type Answer, type Change } from './change'
import { refresh } from './refresh'
import type { Settings } from './types'

const REFRESH_SECONDS = 15

const plugin = new Plugin<Settings>('delivery', '1.1.0')

plugin
  .offer('read-tree-node', ({ address, core }) => answerNode(core, address))
  .offer('read-tree-rows', ({ address, core, settings }) => answerRows(core, settings, address))
  .offer('read-run', ({ address, core }) => answerRun(core, address))
  .offer('list-next-actions', ({ address, core, settings }) => answerNext(core, settings, address))
  .offer('change-run', ({ address, core, settings, input }) =>
    changeRun(core, settings, address, input as Change),
  )
  .offer('answer-question', ({ address, core, settings, input }) =>
    answerQuestion(core, settings, address, input as Answer),
  )
  .every(REFRESH_SECONDS, ({ core, settings }) => refresh(core, settings))
  .start()
