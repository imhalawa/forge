import { readOldStore, type Core } from '../../../packages/sdk/src'

import { GONE_SECONDS, nowInSeconds, saveSession, SESSIONS, stateOf } from './sessions'
import type { AgentState, Session, Settings } from './types'

export type OldSession = {
  id: string
  folder: string
  seenAt: number
  state: string | null
  note: string | null
  since: number | null
}

const SELECT_OLD_SESSIONS = `
  select sessions.id, sessions.cwd as folder, sessions.seen_at as seenAt, chats.state, chats.note, chats.since
  from sessions left join chats on chats.session = sessions.id
`
const LIVE_STATES: readonly AgentState[] = ['working', 'waiting', 'idle']

const liveState = (word: string | null): AgentState => LIVE_STATES.find(state => state === word) ?? 'idle'

export const isNews = (old: OldSession, known: Session | undefined, now: number): boolean => {
  if (!known) return true
  const hasOwnSessionPart = known.isReported && stateOf(known, now) !== 'gone'
  return !hasOwnSessionPart && old.seenAt > known.seenAt
}

export const mirrorSessions = async (
  core: Core,
  settings: Settings,
  oldSessions: OldSession[],
  now = nowInSeconds(),
): Promise<void> => {
  const documents = await core.list<Session>(SESSIONS)
  const known = new Map(documents.map(document => [document.key, document.value]))

  for (const old of oldSessions) {
    if (!isNews(old, known.get(old.id), now)) continue

    const isGone = old.seenAt < now - GONE_SECONDS
    const session = await saveSession(core, settings, old.id, {
      state: isGone ? 'gone' : liveState(old.state),
      folder: old.folder,
      seenAt: old.seenAt,
      note: old.note ?? undefined,
      since: old.since ?? old.seenAt,
      isReported: false,
    })
    known.set(old.id, session)
  }

  for (const [sessionId, session] of known) {
    if (session.state === 'gone' || stateOf(session, now) !== 'gone') continue
    await saveSession(core, settings, sessionId, { state: 'gone' })
  }
}

export const mirrorOldStore = async (core: Core, settings: Settings): Promise<void> => {
  const oldSessions = readOldStore<OldSession>(SELECT_OLD_SESSIONS)
  await mirrorSessions(core, settings, oldSessions)
}
