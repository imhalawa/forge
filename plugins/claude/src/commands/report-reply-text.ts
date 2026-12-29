import type { Asked } from '@imhalawa/forge-sdk'
import { anything, fields, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { checkSessionId } from '../domain/session-address'
import type { Settings } from '../settings'
import { keepReply } from '../store/live'

export const about = 'The Forge session plugin passes on the reply as far as it is written.'
export const input = fields({ session: text, text })
export const output = anything

export default async ({ core, input: said }: Asked<Settings, ValueOf<typeof input>>) => {
  await keepReply(core, checkSessionId(said.session), said.text)
  return {}
}
