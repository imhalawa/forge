import type { Core } from '../../../packages/sdk/src'
import type { NewLink, StoredDocument } from '../../../packages/sdk/src/core-types'

import { addressOf } from './addresses'
import type { AgentState, Session, Settings } from './types'

export const SESSIONS = 'sessions'
export const GONE_SECONDS = 120

const WORKS_ON = 'agent.works-on'
const FOLLOWS = 'agent.follows'

export type SessionChanges = Partial<Session> & { state: AgentState }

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

const folderLink = (settings: Settings, sessionId: string, folder: string): NewLink => {
  const to = settings.folderAddress.replace('{folder}', folder)
  return { from: addressOf(sessionId), name: WORKS_ON, to }
}

const followLink = (sessionId: string, to: string): NewLink => ({ from: addressOf(sessionId), name: FOLLOWS, to })

const linksOf = (settings: Settings, sessionId: string, session: Session | undefined): NewLink[] => {
  if (!session) return []
  const follows = session.follows.map(to => followLink(sessionId, to))
  return session.folder ? [folderLink(settings, sessionId, session.folder), ...follows] : follows
}

const isSameLink = (first: NewLink, second: NewLink): boolean => first.name === second.name && first.to === second.to

export const readSession = (core: Core, sessionId: string): Promise<StoredDocument<Session> | undefined> =>
  core.get<Session>(SESSIONS, sessionId)

export const saveSession = async (
  core: Core,
  settings: Settings,
  sessionId: string,
  changes: SessionChanges,
): Promise<Session> => {
  const stored = await readSession(core, sessionId)
  const before = stored?.value
  const session = mergeSession(before, changes, nowInSeconds())

  const oldLinks = linksOf(settings, sessionId, before)
  const links = linksOf(settings, sessionId, session)
  const unlinks = oldLinks.filter(old => !links.some(link => isSameLink(old, link)))

  const address = addressOf(sessionId)
  const data = { state: session.state, title: session.title }
  const hasChanged = before?.state !== session.state
  const events = hasChanged ? [{ name: 'agent.changed@1', address, data }] : []

  await core.commit({
    writes: [{ collection: SESSIONS, key: sessionId, value: session }],
    links,
    unlinks,
    events,
  })
  return session
}
