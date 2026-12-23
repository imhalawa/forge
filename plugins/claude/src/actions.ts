import { statSync } from 'node:fs'

import { Problem, type Core } from '../../../packages/sdk/src'

import { addressOf } from './addresses'
import { resumeSession, startSession, stopSession } from './background'
import { nextMessageId, queueMessage } from './messages'
import type { Run } from './runner'
import { readSession, saveSession, stateOf } from './sessions'
import type { Settings } from './types'

type Doing = {
  core: Core
  settings: Settings
  run: Run
}

export type Start = {
  folder: string
  title: string
  brief: string
}

const resuming = new Set<string>()

const isFolder = (path: string): boolean => statSync(path, { throwIfNoEntry: false })?.isDirectory() ?? false

export const start = async ({ core, settings, run }: Doing, asked: Start): Promise<{ address: string }> => {
  if (!isFolder(asked.folder)) throw new Problem('refused', `There is no folder ${asked.folder}.`)

  const sessionId = await startSession(run, settings, asked)
  const { title, folder } = asked
  await saveSession(core, settings, sessionId, { state: 'working', title, folder })
  return { address: addressOf(sessionId) }
}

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

export const send = async (doing: Doing, sessionId: string, text: string): Promise<{ isDelivered: boolean }> => {
  const stored = await readSession(doing.core, sessionId)
  const session = stored?.value
  const isAsleep = session !== undefined && stateOf(session) === 'gone'

  if (isAsleep && session.folder && isFolder(session.folder)) {
    const isDelivered = await wake(doing, sessionId, session.folder, text)
    if (isDelivered) return { isDelivered }
  }

  await queueMessage(doing.core, sessionId, { id: nextMessageId(), kind: 'message', text })
  return { isDelivered: false }
}

export const stop = async ({ core, settings, run }: Doing, sessionId: string): Promise<object> => {
  await stopSession(run, sessionId)
  await saveSession(core, settings, sessionId, { state: 'gone', seenAt: 0 })
  return {}
}
