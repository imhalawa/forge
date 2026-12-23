import type { Asked } from '@imhalawa/forge-sdk'
import { anything } from '@imhalawa/forge-sdk/shapes'

import { stopSession as stopInBackground } from '../adapters/background-sessions'
import { type Doing, doing } from '../adapters/claude-program'
import { sessionIdOf } from '../domain/session-address'
import type { Settings } from '../settings'
import { saveSession } from '../store/sessions'

export const about = 'Stops a session.'
export const output = anything

export const stopRunningSession = async ({ core, settings, run }: Doing, sessionId: string): Promise<object> => {
  await stopInBackground(run, sessionId)
  await saveSession(core, settings, sessionId, { state: 'gone', seenAt: 0 })
  return {}
}

export default (asked: Asked<Settings>) => {
  const sessionId = sessionIdOf(asked.address)
  return stopRunningSession(doing(asked), sessionId)
}
