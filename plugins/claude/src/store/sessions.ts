import type { Core, StoredDocument } from '@imhalawa/forge-sdk'

import { mergeSession, nowInSeconds, type Session, type SessionChanges } from '../domain/session'
import { addressOf } from '../domain/session-address'
import { isSameLink, linksOf } from '../domain/session-links'
import type { Settings } from '../settings'

export const SESSIONS = 'sessions'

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
  const events = hasChanged ? [{ name: 'session-updated', address, data }] : []

  await core.commit({
    writes: [{ collection: SESSIONS, key: sessionId, value: session }],
    links,
    unlinks,
    events,
  })
  return session
}
