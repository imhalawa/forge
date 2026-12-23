import type { Asked } from '@imhalawa/forge-sdk'

import { stateOf } from '../domain/session'
import { sessionIdOf } from '../domain/session-address'
import type { Settings } from '../settings'
import { readSession as readStoredSession } from '../store/sessions'

export const readSession = async ({ address, core }: Asked<Settings>) => {
  const stored = await readStoredSession(core, sessionIdOf(address))
  if (!stored) return undefined
  const { since, note, title, folder } = stored.value
  return { state: stateOf(stored.value), since, note, title, folder }
}
