import type { NewLink } from '@imhalawa/forge-sdk'

import type { Settings } from '../settings'
import type { Session } from './session'
import { addressOf } from './session-address'

const WORKS_ON = 'agent.works-on'
const FOLLOWS = 'agent.follows'

const folderLink = (settings: Settings, sessionId: string, folder: string): NewLink => {
  const to = settings.folderAddress.replace('{folder}', folder)
  return { from: addressOf(sessionId), name: WORKS_ON, to }
}

const followLink = (sessionId: string, to: string): NewLink => ({ from: addressOf(sessionId), name: FOLLOWS, to })

export const linksOf = (settings: Settings, sessionId: string, session: Session | undefined): NewLink[] => {
  if (!session) return []
  const follows = session.follows.map(to => followLink(sessionId, to))
  return session.folder ? [folderLink(settings, sessionId, session.folder), ...follows] : follows
}

export const isSameLink = (first: NewLink, second: NewLink): boolean =>
  first.name === second.name && first.to === second.to
