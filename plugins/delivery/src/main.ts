import { Plugin } from '../../../packages/sdk/src'
import { answerNext, answerNode, answerRows, answerRun } from './answers'
import { answerQuestion, changeRun, type Answer, type Change } from './change'
import { refresh } from './refresh'
import type { Settings } from './types'

const REFRESH_SECONDS = 15

const plugin = new Plugin<Settings>('delivery', '1.1.0')

plugin
  .offer('tree.node@1', ({ address, core }) => answerNode(core, address))
  .offer('tree.rows@1', ({ address, core, settings }) => answerRows(core, settings, address))
  .offer('delivery.run@1', ({ address, core }) => answerRun(core, address))
  .offer('delivery.next@1', ({ address, core, settings }) => answerNext(core, settings, address))
  .offer('delivery.change@1', ({ address, core, settings, input }) =>
    changeRun(core, settings, address, input as Change),
  )
  .offer('delivery.answer@1', ({ address, core, settings, input }) =>
    answerQuestion(core, settings, address, input as Answer),
  )
  .every(REFRESH_SECONDS, ({ core, settings }) => refresh(core, settings))
  .start()
