import type { EngineInterface } from 'claude-code'

import { callCore, CoreIsDown } from '../adapters/core-client'
import { state } from './pane-state'
import type { DrawnNode } from '../domain/tree-rows'

const CHANGE_EVENTS = [
  'ticket-updated',
  'change-updated',
  'deploy-updated',
  'session-updated',
  'run-updated',
  'question-asked',
  'review-sent',
  'review-approved',
  'tests-finished',
  'plugin-updated',
  'notice-raised',
]
const NOTICE = 'notice-raised'

type CoreEvent = {
  id: number
  name: string
  data: { text?: string }
}

function failed($: EngineInterface, error: unknown): void {
  state.isCoreDown = error instanceof CoreIsDown
  state.problem = error instanceof Error ? error.message : String(error)
  state.lastEventId = undefined
  $.ui.invalidate('ui.render')
}

export async function readTree($: EngineInterface): Promise<void> {
  try {
    const after = await callCore<number>($, 'events.last', {})
    const tree = await callCore<{ roots: DrawnNode[] }>($, 'request', { contract: 'read-tree' })
    Object.assign(state, { roots: tree.roots, lastEventId: after, isCoreDown: false, problem: undefined })
    $.ui.invalidate('ui.render')
  } catch (error) {
    failed($, error)
  }
}

export async function followEvents($: EngineInterface): Promise<void> {
  if (state.lastEventId === undefined) return readTree($)

  try {
    const events = await callCore<CoreEvent[]>($, 'events', { names: CHANGE_EVENTS, after: state.lastEventId })
    if (events.length === 0) return

    for (const event of events) {
      if (event.name === NOTICE && event.data.text) $.ui.toast(event.data.text)
    }
    await readTree($)
  } catch (error) {
    failed($, error)
  }
}
