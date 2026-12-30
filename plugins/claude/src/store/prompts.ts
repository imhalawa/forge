import { type Core, Problem, toProblem } from '@imhalawa/forge-sdk'

import { isOpen, type Prompt } from '../domain/prompt'
import { nowInSeconds } from '../domain/session'
import { addressOf } from '../domain/session-address'

const PROMPTS = 'prompts'

const keyOf = (sessionId: string, id: string): string => `${sessionId}/${id}`

export const promptsOf = async (core: Core, sessionId: string): Promise<Prompt[]> => {
  const documents = await core.list<Prompt>(PROMPTS, `${sessionId}/`)
  return documents.map(document => document.value).toSorted((one, two) => one.at - two.at)
}

export const openPromptsBySession = async (core: Core): Promise<Map<string, Prompt>> => {
  const documents = await core.list<Prompt>(PROMPTS)
  const open = documents.filter(({ value }) => isOpen(value, nowInSeconds()))
  const newestFirst = open.toSorted((one, two) => two.value.at - one.value.at)
  return new Map(newestFirst.map(({ key, value }) => [key.slice(0, key.indexOf('/')), value]))
}

export const readPrompt = (core: Core, sessionId: string, id: string) =>
  core.get<Prompt>(PROMPTS, keyOf(sessionId, id))

export const addPrompt = async (core: Core, sessionId: string, prompt: Prompt): Promise<void> => {
  const write = { collection: PROMPTS, key: keyOf(sessionId, prompt.id), value: prompt, expects: 0 }
  if (await readPrompt(core, sessionId, prompt.id)) throw new Problem('refused', 'This prompt is already open.')
  await core.commit({ writes: [write] })
  await core.changed(addressOf(sessionId))
}

export const replacePrompt = async (
  core: Core,
  sessionId: string,
  { version, value }: { version: number; value: Prompt },
  told?: string,
): Promise<void> => {
  const write = { collection: PROMPTS, key: keyOf(sessionId, value.id), value, expects: version }
  const data = { text: told, show: ['activity'] }
  const event = { name: 'session-prompt-answered', address: addressOf(sessionId), data }
  try {
    await core.commit({ writes: [write], events: told ? [event] : [] })
  } catch (error) {
    if (toProblem(error).code !== 'changed') throw error
    throw new Problem('refused', 'The prompt changed while you answered. Read it again.')
  }
}

export const removePrompt = async (core: Core, sessionId: string, id: string): Promise<void> => {
  await core.delete(PROMPTS, keyOf(sessionId, id))
  await core.changed(addressOf(sessionId))
}
