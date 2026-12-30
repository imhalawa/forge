import type { Asked } from '@imhalawa/forge-sdk'
import { anything, fields, flag, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { isOpen } from '../domain/prompt'
import { nowInSeconds } from '../domain/session'
import { checkSessionId } from '../domain/session-address'
import type { Settings } from '../settings'
import { addPrompt, promptsOf, removePrompt } from '../store/prompts'

export const about = 'The permission hook of a session says what it waits for.'
export const input = fields({ session: text, prompt: text, tool: text, input: anything }, { isFromSubAgent: flag })
export const output = anything

export default async ({ core, input: said }: Asked<Settings, ValueOf<typeof input>>) => {
  const sessionId = checkSessionId(said.session)
  const now = nowInSeconds()
  const quiet = (await promptsOf(core, sessionId)).filter(one => !isOpen(one, now) && !one.answer)
  for (const { id } of quiet) await removePrompt(core, sessionId, id)

  await addPrompt(core, sessionId, {
    id: checkSessionId(said.prompt),
    tool: said.tool,
    input: said.input as Record<string, unknown>,
    isFromSubAgent: said.isFromSubAgent ?? false,
    at: now,
    seenAt: now,
  })
  return {}
}
