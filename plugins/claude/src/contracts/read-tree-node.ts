import type { Asked } from '@imhalawa/forge-sdk'
import { basename } from 'node:path'

import { type AgentState, nowInSeconds, type Session, stateOf } from '../domain/session'
import { sessionIdOf } from '../domain/session-address'
import type { Settings } from '../settings'
import { readSession } from '../store/sessions'

const TONES: Record<AgentState, string> = { working: 'active', waiting: 'attention', idle: 'neutral', gone: 'neutral' }
const SHORT_ID_LENGTH = 8

export const toNode = (sessionId: string, session: Session, now = nowInSeconds()) => {
  const state = stateOf(session, now)
  const folderName = session.folder ? basename(session.folder) : undefined
  const label = session.title ?? folderName ?? sessionId.slice(0, SHORT_ID_LENGTH)
  const stop = { label: 'Stop', contract: 'stop-session', confirm: 'Stop this session?' }

  return {
    label,
    icon: 'agent',
    state,
    tone: TONES[state],
    note: state === 'gone' ? undefined : session.note,
    actions: state === 'gone' ? [] : [stop],
  }
}

export const readTreeNode = async ({ address, core }: Asked<Settings>) => {
  const sessionId = sessionIdOf(address)
  const stored = await readSession(core, sessionId)
  return stored ? toNode(sessionId, stored.value) : undefined
}
