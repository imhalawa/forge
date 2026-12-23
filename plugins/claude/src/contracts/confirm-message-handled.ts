import { type Asked, type Core, Problem } from '@imhalawa/forge-sdk'

import type { Settings } from '../settings'
import { keepFailedMessage, readMessage, removeMessage } from '../store/messages'
import { waitingTools } from '../store/waiting-tools'

export type Handled = {
  session: string
  message: number
  result?: unknown
  problem?: string
}

export const handleMessage = async (core: Core, { session, message: id, result, problem }: Handled): Promise<void> => {
  const message = await readMessage(core, session, id)
  if (!message) return

  if (message.kind === 'tool') {
    const waiting = waitingTools.get(id)
    if (problem) waiting?.reject(new Problem('refused', problem))
    else waiting?.resolve(result ?? null)
    return
  }

  if (problem) await keepFailedMessage(core, session, message, problem)
  else await removeMessage(core, session, id)
}

export const confirmMessageHandled = async ({ core, input }: Asked<Settings, Handled>) => {
  await handleMessage(core, input)
  return {}
}
