import { Problem, type Core } from '../../../packages/sdk/src'

import {
  keepFailedMessage, nextMessageId, queueMessage, readMessage, removeMessage, waitingMessages,
} from './messages'
import { SESSIONS, stateOf } from './sessions'
import type { Message, Session } from './types'

const ANSWER_MILLISECONDS = 110_000
const NO_SESSION = 'Open a Claude session to read this.'

type Waiting = {
  resolve: (result: unknown) => void
  reject: (problem: Problem) => void
}

export type Handled = {
  session: string
  message: number
  result?: unknown
  problem?: string
}

const waitingTools = new Map<number, Waiting>()

export const chooseSession = async (core: Core, sessionId?: string): Promise<string> => {
  const documents = await core.list<Session>(SESSIONS)
  const live = documents.filter(({ value }) => value.isReported && stateOf(value) !== 'gone')
  const newestFirst = live.sort((first, second) => second.value.seenAt - first.value.seenAt)
  const chosen = newestFirst.find(({ key }) => sessionId === undefined || key === sessionId)

  if (chosen) return chosen.key
  throw new Problem('refused', NO_SESSION)
}

export const askTool = async (
  core: Core,
  sessionId: string,
  tool: string,
  input: unknown,
  timeoutMilliseconds = ANSWER_MILLISECONDS,
): Promise<{ result: unknown }> => {
  const id = nextMessageId()
  const answer = Promise.withResolvers<unknown>()
  waitingTools.set(id, answer)

  const giveUp = () => answer.reject(new Problem('refused', 'No Claude session answered in time.'))
  const timer = setTimeout(giveUp, timeoutMilliseconds)

  try {
    await queueMessage(core, sessionId, { id, kind: 'tool', text: tool, input })
    const result = await answer.promise
    return { result }
  } finally {
    clearTimeout(timer)
    waitingTools.delete(id)
    await removeMessage(core, sessionId, id)
  }
}

export const messagesFor = async (core: Core, sessionId: string): Promise<Message[]> => {
  const messages = await waitingMessages(core, sessionId)
  return messages.filter(message => message.kind !== 'tool' || waitingTools.has(message.id))
}

export const handleMessage = async (core: Core, { session, message: id, result, problem }: Handled): Promise<void> => {
  const message = await readMessage(core, session, id)
  if (!message) return

  if (message.kind === 'tool') {
    const waiting = waitingTools.get(id)
    if (problem) waiting?.reject(new Problem('refused', problem))
    else waiting?.resolve(result ?? null)
    return
  }

  if (problem) await keepFailedMessage(core, session, message, problem)
  else await removeMessage(core, session, id)
}
