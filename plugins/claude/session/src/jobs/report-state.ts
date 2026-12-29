import type { EngineInterface } from 'claude-code'

import { act, addressOf } from '../adapters/core-client'

export type State = 'working' | 'waiting' | 'idle'

let current: { state: State; note?: string } = { state: 'idle' }
let reporting: Promise<unknown> = Promise.resolve()

export const stateNow = (): State => current.state

// Only a turn counts as busy: a local command reports "working" and never ends.
let inTurn = false

export const isInTurn = (): boolean => inTurn

export const turnRuns = (runs: boolean): void => {
  inTurn = runs
}

export function report($: EngineInterface, state: State, note?: string): void {
  current = { state, note }
  reporting = reporting
    .then(async () => {
      const session = await $.session.id()
      const folder = await $.session.cwd()
      await act($, 'report-session-state', addressOf(session), { session, state, folder, ...(note ? { note } : {}) })
    })
    .catch(() => undefined)
}

export function reportAgain($: EngineInterface): void {
  return report($, current.state, current.note)
}
