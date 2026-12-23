import type { Asked, Core } from '@imhalawa/forge-sdk'

import { type AgentState, nowInSeconds } from '../domain/session'
import { checkSessionId } from '../domain/session-address'
import type { Settings } from '../settings'
import { saveSession } from '../store/sessions'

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

export const reportSessionState = ({ core, settings, input }: Asked<Settings, Report>) => report(core, settings, input)
