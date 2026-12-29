import { type Asked, type Core, Problem } from '@imhalawa/forge-sdk'
import { anything } from '@imhalawa/forge-sdk/shapes'

import { sessionIdOf } from '../domain/session-address'
import type { Settings } from '../settings'
import { readSession, saveSession } from '../store/sessions'

export const about = 'Stops the reply an agent session is working on. The session itself goes on.'
export const output = anything

export const interrupt = async (core: Core, settings: Settings, sessionId: string): Promise<object> => {
  const stored = await readSession(core, sessionId)
  if (!stored) throw new Problem('refused', 'This session is not known.')
  await saveSession(core, settings, sessionId, { state: stored.value.state, interruptAt: Date.now() })
  return {}
}

export default ({ core, settings, address }: Asked<Settings>) => interrupt(core, settings, sessionIdOf(address))
