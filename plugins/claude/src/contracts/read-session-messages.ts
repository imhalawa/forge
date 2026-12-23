import type { Asked } from '@imhalawa/forge-sdk'

import { sessionIdOf } from '../domain/session-address'
import type { Settings } from '../settings'
import { waitingMessages } from '../store/messages'

export const readSessionMessages = async ({ address, core }: Asked<Settings>) => {
  const messages = await waitingMessages(core, sessionIdOf(address))
  return { messages }
}
