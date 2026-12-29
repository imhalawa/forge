import { Problem } from '@imhalawa/forge-sdk'

const PREFIX = 'claude:'
const ID = /^[A-Za-z0-9][A-Za-z0-9_-]*$/

export type ChatAddress = {
  sessionId: string
  subAgentId?: string
}

export const addressOf = (sessionId: string): string => `${PREFIX}${sessionId}`

export const subAgentAddressOf = (sessionId: string, subAgentId: string): string =>
  `${addressOf(sessionId)}/${subAgentId}`

export const checkSessionId = (sessionId: string): string => {
  if (ID.test(sessionId)) return sessionId
  throw new Problem('invalid-input', 'This is not a Claude Code session id.')
}

export const sessionIdOf = (address: string): string => checkSessionId(address.slice(PREFIX.length))

export const chatAddressOf = (address: string): ChatAddress => {
  const [sessionId = '', subAgentId, ...rest] = address.slice(PREFIX.length).split('/')
  checkSessionId(sessionId)
  if (subAgentId === undefined) return { sessionId }
  if (ID.test(subAgentId) && rest.length === 0) return { sessionId, subAgentId }
  throw new Problem('invalid-input', 'This is not the address of a sub-agent.')
}
