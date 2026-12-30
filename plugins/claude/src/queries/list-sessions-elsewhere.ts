import type { Asked } from '@imhalawa/forge-sdk'
import { fields, list, text } from '@imhalawa/forge-sdk/shapes'

import { listSessions } from '../adapters/background-sessions'
import { runnerFor } from '../adapters/claude-program'
import { addressOf } from '../domain/session-address'
import type { Settings } from '../settings'

export const about = 'The agent sessions that run in a terminal of their own, which no other terminal can open.'
export const output = fields({ addresses: list(text) })

export default async ({ settings }: Asked<Settings>) => {
  const listed = await listSessions(runnerFor(settings.program))
  const elsewhere = listed.filter(session => !session.id && session.pid !== undefined)
  return { addresses: elsewhere.map(session => addressOf(session.sessionId)) }
}
