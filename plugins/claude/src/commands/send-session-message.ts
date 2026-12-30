import type { Asked } from '@imhalawa/forge-sdk'
import { fields, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { isFolder, resumeSession } from '../adapters/background-sessions'
import { type Doing, doing } from '../adapters/claude-program'
import { stateOf } from '../domain/session'
import { sessionIdOf } from '../domain/session-address'
import type { Settings } from '../settings'
import { nextMessageId, queueMessage } from '../store/messages'
import { readSession, saveSession } from '../store/sessions'

export const about = 'Sends a message to a session. If it cannot be delivered now, it is queued.'
export const input = fields({ text }, {
  shown: { ...text, description: 'A short line to show in the chat; the session reads the text unseen.' },
})
export const output = fields({ isDelivered: { type: 'boolean' } })
export const forAgents = true

type Input = ValueOf<typeof input>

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

export const sendMessage = async (doing: Doing, sessionId: string, { text, shown }: Input) => {
  const stored = await readSession(doing.core, sessionId)
  const session = stored?.value
  const isAsleep = session !== undefined && stateOf(session) === 'gone'

  if (isAsleep && session.folder && isFolder(session.folder)) {
    const isDelivered = await wake(doing, sessionId, session.folder, text)
    if (isDelivered) return { isDelivered }
  }

  await queueMessage(doing.core, sessionId, { id: nextMessageId(), text, shown })
  return { isDelivered: false }
}

export default (asked: Asked<Settings, Input>) => {
  const sessionId = sessionIdOf(asked.address)
  return sendMessage(doing(asked), sessionId, asked.input)
}
