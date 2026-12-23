import type { Asked, Core } from '@imhalawa/forge-sdk'

import type { Message } from '../domain/message'
import { sessionIdOf } from '../domain/session-address'
import type { Settings } from '../settings'
import { waitingMessages } from '../store/messages'
import { waitingTools } from '../store/waiting-tools'

export const messagesFor = async (core: Core, sessionId: string): Promise<Message[]> => {
  const messages = await waitingMessages(core, sessionId)
  return messages.filter(message => message.kind !== 'tool' || waitingTools.has(message.id))
}

export const readSessionMessages = async ({ address, core }: Asked<Settings>) => {
  const messages = await messagesFor(core, sessionIdOf(address))
  return { messages }
}
