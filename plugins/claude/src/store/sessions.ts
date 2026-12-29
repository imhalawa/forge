import { type Core, type NewEvent, type StoredDocument, toProblem } from '@imhalawa/forge-sdk'

import { mergeSession, nowInSeconds, type Session, type SessionChanges } from '../domain/session'
import { addressOf } from '../domain/session-address'
import { isSameLink, linksOf } from '../domain/session-links'
import type { Settings } from '../settings'

export const SESSIONS = 'sessions'

const MOST_TRIES = 5

const SHORT_ID = 8

const toldFor = (sessionId: string, { state, title, folder, note }: Session) => {
  const name = title ?? folder?.split('/').at(-1) ?? sessionId.slice(0, SHORT_ID)
  if (state === 'waiting') {
    const text = note ? `${name} waits for you: ${note}` : `${name} waits for you`
    return { text, show: ['activity', 'toast'] }
  }
  if (state !== 'idle') return {}
  const text = note ? `${name}: ${note}` : `${name} is done`
  return { text, show: ['toast'] }
}

type Change = (before: Session | undefined) => { session: Session; events: NewEvent[] }

export const readSession = (core: Core, sessionId: string): Promise<StoredDocument<Session> | undefined> =>
  core.get<Session>(SESSIONS, sessionId)

const changeOnce = async (core: Core, settings: Settings, sessionId: string, change: Change): Promise<Session> => {
  const stored = await readSession(core, sessionId)
  const before = stored?.value
  const { session, events } = change(before)

  const oldLinks = linksOf(settings, sessionId, before)
  const links = linksOf(settings, sessionId, session)
  const unlinks = oldLinks.filter(old => !links.some(link => isSameLink(old, link)))

  const write = { collection: SESSIONS, key: sessionId, value: session, expects: stored?.version ?? 0 }
  await core.commit({ writes: [write], links, unlinks, events })
  return session
}

const changeSession = async (core: Core, settings: Settings, sessionId: string, change: Change): Promise<Session> => {
  for (let tries = 1; ; tries += 1) {
    try {
      return await changeOnce(core, settings, sessionId, change)
    } catch (error) {
      if (toProblem(error).code !== 'changed' || tries === MOST_TRIES) throw error
    }
  }
}

export const saveSession = (
  core: Core,
  settings: Settings,
  sessionId: string,
  changes: SessionChanges,
): Promise<Session> =>
  changeSession(core, settings, sessionId, before => {
    const session = mergeSession(before, changes, nowInSeconds())
    const data = { state: session.state, title: session.title, ...toldFor(sessionId, session) }
    const hasChanged = before?.state !== session.state
    const events = hasChanged ? [{ name: 'session-updated', address: addressOf(sessionId), data }] : []
    return { session, events }
  })

export const nestSession = (
  core: Core,
  settings: Settings,
  sessionId: string,
  partOf: string | undefined,
): Promise<Session> =>
  changeSession(core, settings, sessionId, before => {
    const session = { ...before!, partOf }
    const data = partOf ? { partOf } : {}
    return { session, events: [{ name: 'session-nested', address: addressOf(sessionId), data }] }
  })
