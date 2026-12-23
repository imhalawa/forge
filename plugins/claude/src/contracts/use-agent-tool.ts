import { type Asked, type Core, Problem } from '@imhalawa/forge-sdk'

import { type Session, stateOf } from '../domain/session'
import { sessionIdOf } from '../domain/session-address'
import type { Settings } from '../settings'
import { nextMessageId, queueMessage, removeMessage } from '../store/messages'
import { SESSIONS } from '../store/sessions'
import { waitingTools } from '../store/waiting-tools'

const ANSWER_MILLISECONDS = 110_000
const NO_SESSION = 'Open a Claude session to read this.'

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

export const useAgentTool = async ({ address, core, input }: Asked<Settings, { tool: string; input?: unknown }>) => {
  const askedSession = address ? sessionIdOf(address) : undefined
  const sessionId = await chooseSession(core, askedSession)
  return askTool(core, sessionId, input.tool, input.input)
}
