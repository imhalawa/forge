import type { Asked, Core } from '@imhalawa/forge-sdk'
import { anything, fields, list, number, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { type AgentState, nowInSeconds, type Session } from '../domain/session'
import { addressOf, checkSessionId } from '../domain/session-address'
import { state } from '../domain/shapes'
import type { Settings } from '../settings'
import { readSession, saveSession } from '../store/sessions'

export const about = 'The session part tells the harness how a session is doing.'
const context = fields({}, { percent: number })
export const input = fields({ session: text, state }, {
  title: text, folder: text, note: text, follows: list(text), context, turnTokens: number,
})
export const output = anything

export type Report = ValueOf<typeof input>

const usageOf = (session?: Session): string => `${session?.context?.percent} ${session?.tokens}`

export const report = async (core: Core, settings: Settings, { session, ...said }: Report): Promise<object> => {
  const sessionId = checkSessionId(session)
  const given = Object.fromEntries(Object.entries(said).filter(([, value]) => value !== undefined))

  const changes = { ...given, state: said.state, seenAt: nowInSeconds() }
  const before = (await readSession(core, sessionId))?.value
  const saved = await saveSession(core, settings, sessionId, changes)
  if (usageOf(before) !== usageOf(saved)) await core.changed(addressOf(sessionId))
  return {}
}

export default ({ core, settings, input }: Asked<Settings, Report>) => report(core, settings, input)
