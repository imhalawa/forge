import type { Asked } from '@imhalawa/forge-sdk'
import { anything, fields, flag, list, number, text } from '@imhalawa/forge-sdk/shapes'

import { isOpen } from '../domain/prompt'
import { nowInSeconds } from '../domain/session'
import { sessionIdOf } from '../domain/session-address'
import type { Settings } from '../settings'
import { promptsOf } from '../store/prompts'

const prompt = fields(
  { id: text, tool: text, input: anything, isFromSubAgent: flag, at: number, isOpen: flag },
  { answer: anything },
)

export const about = 'The permission prompts, questions and plans one agent session waits for.'
export const output = fields({ prompts: list(prompt) })

export default async ({ address, core }: Asked<Settings>) => {
  const now = nowInSeconds()
  const stored = await promptsOf(core, sessionIdOf(address))
  const prompts = stored.map(({ seenAt, ...shown }) => ({ ...shown, isOpen: isOpen({ ...shown, seenAt }, now) }))
  return { prompts }
}
