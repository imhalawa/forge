import type { EngineInterface } from 'claude-code'

import { callCore, CoreIsDown } from './core'
import { state } from './state'
import type { DrawnNode } from './tree'

const CHANGE_EVENTS = [
  'work.changed@1',
  'change.changed@1',
  'deploy.changed@1',
  'agent.changed@1',
  'delivery.changed@1',
  'delivery.asked@1',
  'review.sent@1',
  'review.approved@1',
  'test.finished@1',
  'core.plugin-changed@1',
  'notice@1',
]
const NOTICE = 'notice@1'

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
    const tree = await callCore<{ roots: DrawnNode[] }>($, 'request', { contract: 'tree.view@1' })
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
