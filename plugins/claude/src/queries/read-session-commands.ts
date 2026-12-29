import type { Asked } from '@imhalawa/forge-sdk'
import { fields, list, text } from '@imhalawa/forge-sdk/shapes'

import { sessionIdOf } from '../domain/session-address'
import type { Settings } from '../settings'
import { readCommands } from '../store/live'

export const about = 'The slash commands one agent session can run.'
export const output = fields({ commands: list(fields({ name: text, description: text })) })

export default async ({ address, core }: Asked<Settings>) => ({
  commands: await readCommands(core, sessionIdOf(address)),
})
