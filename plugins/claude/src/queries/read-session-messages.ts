import type { Asked } from '@imhalawa/forge-sdk'
import { fields, list, number, text } from '@imhalawa/forge-sdk/shapes'

import { sessionIdOf } from '../domain/session-address'
import type { Settings } from '../settings'
import { waitingMessages } from '../store/messages'
import { readSession } from '../store/sessions'

const message = fields({ id: number, text })

export const about = 'What is waiting for one agent session.'
export const output = fields({ messages: list(message) }, { interruptAt: number })

export default async ({ address, core }: Asked<Settings>) => {
  const sessionId = sessionIdOf(address)
  const messages = await waitingMessages(core, sessionId)
  const interruptAt = (await readSession(core, sessionId))?.value.interruptAt
  return interruptAt === undefined ? { messages } : { messages, interruptAt }
}
