import type { Asked } from '@imhalawa/forge-sdk'
import { basename } from 'node:path'
import { fields, list, text } from '@imhalawa/forge-sdk/shapes'

import { glimpseOf } from '../adapters/session-glimpses'
import type { Glimpse } from '../domain/glimpse'
import { type AgentState, nowInSeconds, type Session, stateOf } from '../domain/session'
import { sessionIdOf } from '../domain/session-address'
import type { Settings } from '../settings'
import { readSession } from '../store/sessions'

const action = fields({ label: text, request: text }, { confirm: text })

export const about = 'How a session looks in the tree.'
export const output = fields(
  { label: text },
  { icon: text, state: text, tone: text, note: text, actions: list(action) },
)

const TONES: Record<AgentState, string> = { working: 'active', waiting: 'attention', idle: 'neutral', gone: 'neutral' }
const SHORT_ID_LENGTH = 8

const noteOf = (session: Session, state: AgentState, { doing, said }: Glimpse): string | undefined => {
  if (state === 'gone') return undefined
  return session.note ?? (state === 'working' ? doing : said)
}

export const toNode = (sessionId: string, session: Session, glimpse: Glimpse = {}, now = nowInSeconds()) => {
  const state = stateOf(session, now)
  const folderName = session.folder ? basename(session.folder) : undefined
  const label = session.title ?? glimpse.title ?? folderName ?? sessionId.slice(0, SHORT_ID_LENGTH)
  const stop = { label: 'Stop', request: 'stop-session', confirm: 'Stop this session?' }

  return {
    label,
    icon: 'agent',
    state,
    tone: TONES[state],
    note: noteOf(session, state, glimpse),
    actions: state === 'gone' ? [] : [stop],
  }
}

export default async ({ address, core, settings }: Asked<Settings>) => {
  const sessionId = sessionIdOf(address)
  const stored = await readSession(core, sessionId)
  if (!stored) return undefined
  return toNode(sessionId, stored.value, await glimpseOf(sessionId, settings.claudeFolder))
}
