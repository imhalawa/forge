import type { Asked } from '@imhalawa/forge-sdk'
import { anything, fields, list, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { checkSessionId } from '../domain/session-address'
import type { Settings } from '../settings'
import { keepCommands } from '../store/live'

export const about = 'The Forge session plugin reports which slash commands a session can run.'
export const input = fields({ session: text, commands: list(fields({ name: text, description: text })) })
export const output = anything

export default async ({ core, input: said }: Asked<Settings, ValueOf<typeof input>>) => {
  await keepCommands(core, checkSessionId(said.session), said.commands)
  return {}
}
