import type { EngineInterface } from 'claude-code'

import { act, addressOf } from '../adapters/core-client'

export type State = 'working' | 'waiting' | 'idle'

let current: { state: State; note?: string } = { state: 'idle' }
let reporting: Promise<unknown> = Promise.resolve()

export const stateNow = (): State => current.state

export type Turn = {
  turnId: string
  startedAt: number
}

let turn: Turn | undefined

export const turnNow = (): Turn | undefined => turn

export const isInTurn = (): boolean => turn !== undefined

export const turnRuns = (turnId?: string): void => {
  turn = turnId === undefined ? undefined : { turnId, startedAt: Date.now() }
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
