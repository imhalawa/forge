import { basename } from 'node:path'

import { nowInSeconds, stateOf } from './sessions'
import type { AgentState, Session } from './types'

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
