import type { Asked, Core } from '@imhalawa/forge-sdk'
import { anything, fields, list, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { type AgentState, nowInSeconds } from '../domain/session'
import { checkSessionId } from '../domain/session-address'
import { state } from '../domain/shapes'
import type { Settings } from '../settings'
import { saveSession } from '../store/sessions'

export const about = 'The session part tells the harness how a session is doing.'
export const input = fields({ session: text, state }, { title: text, folder: text, note: text, follows: list(text) })
export const output = anything

export type Report = ValueOf<typeof input>

export const report = async (core: Core, settings: Settings, { session, ...said }: Report): Promise<object> => {
  const sessionId = checkSessionId(session)
  const given = Object.fromEntries(Object.entries(said).filter(([, value]) => value !== undefined))

  const changes = { ...given, state: said.state, seenAt: nowInSeconds() }
  await saveSession(core, settings, sessionId, changes)
  return {}
}

export default ({ core, settings, input }: Asked<Settings, Report>) => report(core, settings, input)
