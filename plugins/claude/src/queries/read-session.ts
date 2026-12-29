import type { Asked } from '@imhalawa/forge-sdk'
import { fields, number, text } from '@imhalawa/forge-sdk/shapes'

import { stateOf } from '../domain/session'
import { sessionIdOf } from '../domain/session-address'
import { state } from '../domain/shapes'
import type { Settings } from '../settings'
import { readSession as readStoredSession } from '../store/sessions'

export const about = 'The state of one agent session, with its title, folder and note.'
export const output = fields({ state }, {
  since: number, note: text, title: text, folder: text, partOf: text, context: number, tokens: number,
})

export default async ({ address, core }: Asked<Settings>) => {
  const stored = await readStoredSession(core, sessionIdOf(address))
  if (!stored) return undefined
  const { since, note, title, folder, partOf } = stored.value
  const { context, tokens } = stored.value
  return { state: stateOf(stored.value), since, note, title, folder, partOf, context: context?.percent, tokens }
}
