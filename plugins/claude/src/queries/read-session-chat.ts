import type { Asked } from '@imhalawa/forge-sdk'
import { fields, flag, list, oneOf, text } from '@imhalawa/forge-sdk/shapes'

import { linesUntil, pathOf } from '../adapters/session-file'
import { conversationIn } from '../domain/conversation'
import { chatAddressOf } from '../domain/session-address'
import type { Settings } from '../settings'
import { readReply } from '../store/live'

const MOST_ITEMS = 200
const ENOUGH_MESSAGES = 20
const MOST_STEPS = 100

const question = fields({ question: text, options: list(text) })
const planStep = fields({ content: text, status: text })
const item = fields(
  { id: text, kind: oneOf('you', 'agent', 'thinking', 'tool'), text },
  {
    at: text, tool: text, about: text, isDone: flag, isError: flag, isCut: flag, output: text, patch: list(text),
    plannedText: text,
    questions: list(question), plan: list(planStep),
  },
)
const step = fields({ tool: text, about: text }, { at: text })

export const about = 'The newest messages, tool calls and steps of one agent session, or of one of its sub-agents.'
export const output = fields({ items: list(item), steps: list(step) }, { partial: text })

export default async ({ address, core, settings }: Asked<Settings>) => {
  const chat = chatAddressOf(address)
  const teller = chat.subAgentId ? 'sub-agent' : 'session'
  const path = await pathOf(chat, settings.claudeFolder)
  if (!path) return { items: [], steps: [] }

  const isEnough = (lines: string[]) => conversationIn(lines, teller).messages.length >= ENOUGH_MESSAGES
  const { items, steps } = conversationIn(await linesUntil(path, isEnough), teller)
  const read = { items: items.slice(-MOST_ITEMS), steps: steps.slice(-MOST_STEPS) }
  const partial = chat.subAgentId ? undefined : await readReply(core, chat.sessionId)
  return partial ? { ...read, partial } : read
}
