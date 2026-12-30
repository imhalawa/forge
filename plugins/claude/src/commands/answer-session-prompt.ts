import { type Asked, Problem } from '@imhalawa/forge-sdk'
import { anything, fields, mapOf, oneOf, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { type Answer, answersProblem, isOpen, summaryOf } from '../domain/prompt'
import { nowInSeconds } from '../domain/session'
import { addressOf, sessionIdOf } from '../domain/session-address'
import type { Settings } from '../settings'
import { readPrompt, replacePrompt } from '../store/prompts'

const GONE = 'The agent no longer waits for this. It was answered, or the session stopped.'

export const about = 'Answers one permission prompt, question or plan of an agent session.'
export const input = fields(
  { prompt: text, decision: oneOf('allow', 'deny') },
  { message: text, answers: mapOf(text) },
)
export const output = anything
export const pageOnly = true

export default async ({ address, core, input: said }: Asked<Settings, ValueOf<typeof input>>) => {
  const sessionId = sessionIdOf(address)
  const stored = await readPrompt(core, sessionId, said.prompt)
  if (!stored || !isOpen(stored.value, nowInSeconds())) throw new Problem('refused', GONE)

  const { decision, message, answers } = said
  const answer: Answer = { decision, ...(message && { message }), ...(answers && { answers }) }
  const problem = answersProblem(stored.value, answer)
  if (problem) throw new Problem('invalid-input', problem)

  const value = { ...stored.value, answer }
  await replacePrompt(core, sessionId, { version: stored.version, value }, summaryOf(stored.value, answer))
  await core.changed(addressOf(sessionId))
  return {}
}
