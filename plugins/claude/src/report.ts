import type { Core } from '../../../packages/sdk/src'

import { checkSessionId } from './addresses'
import { nowInSeconds, saveSession } from './sessions'
import type { AgentState, Settings } from './types'

export type Report = {
  session: string
  state: AgentState
  title?: string
  folder?: string
  note?: string
  follows?: string[]
}

export const report = async (core: Core, settings: Settings, { session, ...said }: Report): Promise<object> => {
  const sessionId = checkSessionId(session)
  const given = Object.fromEntries(Object.entries(said).filter(([, value]) => value !== undefined))

  const changes = { ...given, state: said.state, seenAt: nowInSeconds(), isReported: true }
  await saveSession(core, settings, sessionId, changes)
  return {}
}
