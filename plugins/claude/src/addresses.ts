import { Problem } from '../../../packages/sdk/src'

const PREFIX = 'claude:'
const SESSION_ID = /^[A-Za-z0-9][A-Za-z0-9_-]*$/

export const addressOf = (sessionId: string): string => `${PREFIX}${sessionId}`

export const checkSessionId = (sessionId: string): string => {
  if (SESSION_ID.test(sessionId)) return sessionId
  throw new Problem('invalid-input', 'This is not a Claude session id.')
}

export const sessionIdOf = (address: string): string => checkSessionId(address.slice(PREFIX.length))
