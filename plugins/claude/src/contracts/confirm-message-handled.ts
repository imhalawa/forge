import type { Asked, Core } from '@imhalawa/forge-sdk'

import type { Settings } from '../settings'
import { keepFailedMessage, readMessage, removeMessage } from '../store/messages'

export type Handled = {
  session: string
  message: number
  problem?: string
}

export const handleMessage = async (core: Core, { session, message: id, problem }: Handled): Promise<void> => {
  const message = await readMessage(core, session, id)
  if (!message) return

  if (problem) await keepFailedMessage(core, session, message, problem)
  else await removeMessage(core, session, id)
}

export const confirmMessageHandled = async ({ core, input }: Asked<Settings, Handled>) => {
  await handleMessage(core, input)
  return {}
}
