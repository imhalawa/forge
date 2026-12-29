import { type Asked, type Core, Problem } from '@imhalawa/forge-sdk'
import { anything, fields, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { addressOf, sessionIdOf } from '../domain/session-address'
import type { Settings } from '../settings'
import { nestSession, readSession } from '../store/sessions'

export const about = 'Moves a session under another session. Leave out partOf to make it top-level again.'
export const input = fields({}, { partOf: text })
export const output = anything

type Input = ValueOf<typeof input>

const refuseLoop = async (core: Core, sessionId: string, partOf: string): Promise<void> => {
  const own = addressOf(sessionId)
  const seen = new Set<string>()

  let above: string | undefined = partOf
  while (above && !seen.has(above)) {
    if (above === own) throw new Problem('refused', 'A session cannot be placed under itself or under a session '
      + 'below it.')
    seen.add(above)
    const session = await readSession(core, sessionIdOf(above))
    if (!session) throw new Problem('not-found', 'Forge has no session with this id.')
    above = session.value.partOf
  }
}

export default async ({ address, core, settings, input: { partOf } }: Asked<Settings, Input>) => {
  const sessionId = sessionIdOf(address)
  if (!(await readSession(core, sessionId))) throw new Problem('not-found', 'Forge has no session with this id.')
  if (partOf) await refuseLoop(core, sessionId, partOf)

  await nestSession(core, settings, sessionId, partOf)
  return {}
}
