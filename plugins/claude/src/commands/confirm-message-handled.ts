import type { InputOf } from '@imhalawa/forge-catalog'
import type { Asked, Core } from '@imhalawa/forge-sdk'

import type { Settings } from '../settings'
import { keepFailedMessage, readMessage, removeMessage } from '../store/messages'

export type Handled = InputOf<'confirm-message-handled'>

export const handleMessage = async (core: Core, { session, message: id, problem }: Handled): Promise<void> => {
  const message = await readMessage(core, session, id)
  if (!message) return

  if (problem) await keepFailedMessage(core, session, message, problem)
  else await removeMessage(core, session, id)
}

export default async ({ core, input }: Asked<Settings, Handled>) => {
  await handleMessage(core, input)
  return {}
}
