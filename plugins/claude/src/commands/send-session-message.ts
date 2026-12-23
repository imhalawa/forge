import type { InputOf } from '@imhalawa/forge-catalog'
import type { Asked } from '@imhalawa/forge-sdk'

import { isFolder, resumeSession } from '../adapters/background-sessions'
import { type Doing, doing } from '../adapters/claude-program'
import { stateOf } from '../domain/session'
import { sessionIdOf } from '../domain/session-address'
import type { Settings } from '../settings'
import { nextMessageId, queueMessage } from '../store/messages'
import { readSession, saveSession } from '../store/sessions'

const resuming = new Set<string>()

const wake = async (doing: Doing, sessionId: string, folder: string, text: string): Promise<boolean> => {
  if (resuming.has(sessionId)) return false

  resuming.add(sessionId)
  try {
    const outcome = await resumeSession(doing.run, sessionId, folder, text)
    if (outcome === 'was-running') return false

    await saveSession(doing.core, doing.settings, sessionId, { state: 'working', seenAt: Date.now() / 1000 })
    return true
  } finally {
    resuming.delete(sessionId)
  }
}

export const sendMessage = async (doing: Doing, sessionId: string, text: string): Promise<{ isDelivered: boolean }> => {
  const stored = await readSession(doing.core, sessionId)
  const session = stored?.value
  const isAsleep = session !== undefined && stateOf(session) === 'gone'

  if (isAsleep && session.folder && isFolder(session.folder)) {
    const isDelivered = await wake(doing, sessionId, session.folder, text)
    if (isDelivered) return { isDelivered }
  }

  await queueMessage(doing.core, sessionId, { id: nextMessageId(), text })
  return { isDelivered: false }
}

export default (asked: Asked<Settings, InputOf<'send-session-message'>>) => {
  const sessionId = sessionIdOf(asked.address)
  return sendMessage(doing(asked), sessionId, asked.input.text)
}
