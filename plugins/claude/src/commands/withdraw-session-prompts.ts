import type { Asked } from '@imhalawa/forge-sdk'
import { anything, fields, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import type { Prompt } from '../domain/prompt'
import { checkSessionId } from '../domain/session-address'
import type { Settings } from '../settings'
import { promptsOf, removePrompt } from '../store/prompts'

export const about = 'Takes away prompts an agent session no longer waits for.'
export const input = fields({ session: text }, { prompt: text, tool: text, input: anything })
export const output = anything

type Which = ValueOf<typeof input>

const chosen = (prompts: Prompt[], { prompt, tool, input: ran }: Which): Prompt[] => {
  if (prompt) return prompts.filter(one => one.id === prompt)
  if (!tool) return prompts.filter(one => !one.isFromSubAgent)

  const matching = prompts.filter(one =>
    one.tool === tool && (ran === undefined || Bun.deepEquals(one.input, ran)))
  const answeredFirst = matching.toSorted((one, two) => Number(!one.answer) - Number(!two.answer))
  return answeredFirst.slice(0, 1)
}

export default async ({ core, input: which }: Asked<Settings, Which>) => {
  const sessionId = checkSessionId(which.session)
  const gone = chosen(await promptsOf(core, sessionId), which)
  for (const { id } of gone) await removePrompt(core, sessionId, id)
  return {}
}
