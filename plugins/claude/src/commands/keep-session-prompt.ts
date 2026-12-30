import type { Asked } from '@imhalawa/forge-sdk'
import { anything, fields, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { nowInSeconds } from '../domain/session'
import { checkSessionId } from '../domain/session-address'
import type { Settings } from '../settings'
import { readPrompt, replacePrompt } from '../store/prompts'

export const about = 'The permission hook of a session still waits for an answer.'
export const input = fields({ session: text, prompt: text })
export const output = anything

export default async ({ core, input: said }: Asked<Settings, ValueOf<typeof input>>) => {
  const sessionId = checkSessionId(said.session)
  const stored = await readPrompt(core, sessionId, said.prompt)
  if (!stored || stored.value.answer) return {}

  const value = { ...stored.value, seenAt: nowInSeconds() }
  await replacePrompt(core, sessionId, { version: stored.version, value })
  return {}
}
