import type { Asked } from '@imhalawa/forge-sdk'
import { fields, list, text } from '@imhalawa/forge-sdk/shapes'

import { listSessions } from '../adapters/background-sessions'
import { runnerFor } from '../adapters/claude-program'
import { addressOf } from '../domain/session-address'
import type { Settings } from '../settings'

export const about = 'The agent sessions that can be opened in a terminal.'
export const output = fields({ addresses: list(text) })

export default async ({ settings }: Asked<Settings>) => {
  const listed = await listSessions(runnerFor(settings.program))
  return { addresses: listed.filter(session => session.id).map(session => addressOf(session.sessionId)) }
}
