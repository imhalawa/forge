import type { Core } from '@imhalawa/forge-sdk'

import type { Message } from '../domain/message'
import { addressOf } from '../domain/session-address'

const MESSAGES = 'messages'

let lastId = 0

export const nextMessageId = (): number => {
  lastId = Math.max(Date.now(), lastId + 1)
  return lastId
}

const keyOf = (sessionId: string, id: number): string => `${sessionId}/${id}`

export const queueMessage = async (core: Core, sessionId: string, message: Message): Promise<void> => {
  const address = addressOf(sessionId)
  const waiting = { name: 'session-message-waiting', address, data: { session: sessionId } }

  await core.commit({
    writes: [{ collection: MESSAGES, key: keyOf(sessionId, message.id), value: message }],
    events: [waiting],
  })
}

export const waitingMessages = async (core: Core, sessionId: string): Promise<Message[]> => {
  const documents = await core.list<Message>(MESSAGES, `${sessionId}/`)
  const messages = documents.map(document => document.value)
  return messages.filter(message => !message.problem)
}

export const readMessage = async (core: Core, sessionId: string, id: number): Promise<Message | undefined> => {
  const document = await core.get<Message>(MESSAGES, keyOf(sessionId, id))
  return document?.value
}

export const removeMessage = async (core: Core, sessionId: string, id: number): Promise<void> => {
  await core.delete(MESSAGES, keyOf(sessionId, id))
}

export const keepFailedMessage = async (
  core: Core,
  sessionId: string,
  message: Message,
  problem: string,
): Promise<void> => {
  await core.put(MESSAGES, keyOf(sessionId, message.id), { ...message, problem })
}
