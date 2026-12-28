import type { Asked } from '@imhalawa/forge-sdk'
import { fields, list, oneOf, text } from '@imhalawa/forge-sdk/shapes'

import { newestLines } from '../adapters/session-file'
import { conversationIn } from '../domain/conversation'
import { sessionIdOf } from '../domain/session-address'
import type { Settings } from '../settings'

const MOST_MESSAGES = 60
const MOST_STEPS = 100

const message = fields({ from: oneOf('you', 'agent'), text }, { at: text })
const step = fields({ tool: text, about: text }, { at: text })

export const about = 'The newest messages and steps of one agent session.'
export const output = fields({ messages: list(message), steps: list(step) })

export default async ({ address, settings }: Asked<Settings>) => {
  const lines = (await newestLines(sessionIdOf(address), settings.claudeFolder)) ?? []
  const { messages, steps } = conversationIn(lines)
  return { messages: messages.slice(-MOST_MESSAGES), steps: steps.slice(-MOST_STEPS) }
}
