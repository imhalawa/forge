import type { Asked } from '@imhalawa/forge-sdk'
import { fields, number, text } from '@imhalawa/forge-sdk/shapes'

import { type Session, stateOf } from '../domain/session'
import { countOfWorking } from '../domain/working-count'
import type { Settings } from '../settings'
import { SESSIONS } from '../store/sessions'

export const about = 'How many agent sessions work now.'
export const output = fields({ amount: number, text })

export default async ({ core }: Asked<Settings>) => {
  const stored = await core.list<Session>(SESSIONS)
  return countOfWorking(stored.map(({ value }) => stateOf(value)))
}
