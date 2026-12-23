import type { Asked } from '@imhalawa/forge-sdk'
import { fields, list, number, text } from '@imhalawa/forge-sdk/shapes'

import { sessionIdOf } from '../domain/session-address'
import type { Settings } from '../settings'
import { waitingMessages } from '../store/messages'

const message = fields({ id: number, text })

export const about = 'What is waiting for one agent session.'
export const output = fields({ messages: list(message) })

export default async ({ address, core }: Asked<Settings>) => {
  const messages = await waitingMessages(core, sessionIdOf(address))
  return { messages }
}
