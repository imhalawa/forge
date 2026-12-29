import type { Asked, Core } from '@imhalawa/forge-sdk'
import { anything, fields, number, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { addressOf } from '../domain/session-address'
import type { Settings } from '../settings'
import { keepFailedMessage, readMessage, removeMessage } from '../store/messages'

export const about = 'The Forge session plugin reports whether a queued message was handled.'
export const input = fields({ session: text, message: number }, { problem: text })
export const output = anything

export type Handled = ValueOf<typeof input>

export const handleMessage = async (core: Core, { session, message: id, problem }: Handled): Promise<void> => {
  const message = await readMessage(core, session, id)
  if (!message) return

  if (problem) await keepFailedMessage(core, session, message, problem)
  else await removeMessage(core, session, id)
  await core.changed(addressOf(session))
}

export default async ({ core, input }: Asked<Settings, Handled>) => {
  await handleMessage(core, input)
  return {}
}
