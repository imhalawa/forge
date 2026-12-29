export type AgentState = 'working' | 'waiting' | 'idle' | 'gone'

export type Session = {
  state: AgentState
  since: number
  seenAt: number
  follows: string[]
  partOf?: string
  note?: string
  title?: string
  folder?: string
  interruptAt?: number
  context?: Context
  tokens?: number
}

export type Context = {
  percent?: number
}

export type SessionChanges = Partial<Session> & { state: AgentState; turnTokens?: number }

export const GONE_SECONDS = 120

export const nowInSeconds = (): number => Date.now() / 1000

export const stateOf = (session: Session, now = nowInSeconds()): AgentState =>
  session.seenAt < now - GONE_SECONDS ? 'gone' : session.state

export const mergeSession = (before: Session | undefined, changes: SessionChanges, now: number): Session => {
  const isSameState = before?.state === changes.state
  const note = changes.note || (isSameState ? before?.note : undefined)
  const { turnTokens, ...kept } = changes
  const tokens = turnTokens ? (before?.tokens ?? 0) + turnTokens : before?.tokens

  return {
    follows: [],
    seenAt: now,
    ...before,
    ...kept,
    note,
    ...(tokens !== undefined && { tokens }),
    since: isSameState ? before.since : (changes.since ?? now),
  }
}
