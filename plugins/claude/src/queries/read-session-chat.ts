import type { Asked } from '@imhalawa/forge-sdk'
import { fields, list, oneOf, text } from '@imhalawa/forge-sdk/shapes'

import { newestLines } from '../adapters/session-file'
import { conversationIn } from '../domain/conversation'
import { chatAddressOf } from '../domain/session-address'
import type { Settings } from '../settings'

const MOST_MESSAGES = 60
const MOST_STEPS = 100

const message = fields({ from: oneOf('you', 'agent'), text }, { at: text })
const step = fields({ tool: text, about: text }, { at: text })

export const about = 'The newest messages and steps of one agent session, or of one of its sub-agents.'
export const output = fields({ messages: list(message), steps: list(step) })

export default async ({ address, settings }: Asked<Settings>) => {
  const chat = chatAddressOf(address)
  const lines = (await newestLines(chat, settings.claudeFolder)) ?? []
  const { messages, steps } = conversationIn(lines, chat.subAgentId ? 'sub-agent' : 'session')
  return { messages: messages.slice(-MOST_MESSAGES), steps: steps.slice(-MOST_STEPS) }
}
