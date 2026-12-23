export type AgentState = 'working' | 'waiting' | 'idle' | 'gone'

export type Session = {
  state: AgentState
  since: number
  seenAt: number
  isReported: boolean
  follows: string[]
  note?: string
  title?: string
  folder?: string
}

export type SessionChanges = Partial<Session> & { state: AgentState }

export const GONE_SECONDS = 120

export const nowInSeconds = (): number => Date.now() / 1000

export const stateOf = (session: Session, now = nowInSeconds()): AgentState =>
  session.seenAt < now - GONE_SECONDS ? 'gone' : session.state

export const mergeSession = (before: Session | undefined, changes: SessionChanges, now: number): Session => {
  const isSameState = before?.state === changes.state
  const note = changes.note || (isSameState ? before?.note : undefined)

  return {
    follows: [],
    isReported: false,
    seenAt: now,
    ...before,
    ...changes,
    note,
    since: isSameState ? before.since : (changes.since ?? now),
  }
}
