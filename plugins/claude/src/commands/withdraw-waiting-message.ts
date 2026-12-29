import type { Asked } from '@imhalawa/forge-sdk'
import { anything, fields, number, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { addressOf, sessionIdOf } from '../domain/session-address'
import type { Settings } from '../settings'
import { removeMessage } from '../store/messages'

export const about = 'Takes back a message the agent session has not read yet.'
export const input = fields({ message: number })
export const output = anything

export default async ({ address, core, input: chosen }: Asked<Settings, ValueOf<typeof input>>) => {
  const sessionId = sessionIdOf(address)
  await removeMessage(core, sessionId, chosen.message)
  await core.changed(addressOf(sessionId))
  return {}
}
