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

let unreported = 0

export const spent = (tokens: number): void => {
  unreported += tokens
}

async function usageNow($: EngineInterface) {
  const usage = await $.session.usage().catch(() => undefined)
  const turnTokens = unreported
  unreported = 0
  return { ...(usage && { context: { percent: usage.context.percent } }), ...(turnTokens > 0 && { turnTokens }) }
}

export function report($: EngineInterface, state: State, note?: string): void {
  current = { state, note }
  reporting = reporting
    .then(async () => {
      const session = await $.session.id()
      const folder = await $.session.cwd()
      const usage = await usageNow($)
      const said = { session, state, folder, ...(note ? { note } : {}), ...usage }
      await act($, 'report-session-state', addressOf(session), said)
    })
    .catch(() => undefined)
}

export function reportAgain($: EngineInterface): void {
  return report($, current.state, current.note)
}
