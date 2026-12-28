import type { Asked } from '@imhalawa/forge-sdk'
import { fields, list, number, oneOf, text } from '@imhalawa/forge-sdk/shapes'

import { lastLines } from '../adapters/session-file'
import { type FoundSubAgent, subAgentFiles } from '../adapters/sub-agent-files'
import { conversationIn } from '../domain/conversation'
import { latestDoing } from '../domain/glimpse'
import { nowInSeconds, stateOf } from '../domain/session'
import { sessionIdOf } from '../domain/session-address'
import { stateOfSubAgent, toSubAgent } from '../domain/sub-agent'
import type { Settings } from '../settings'
import { readSession } from '../store/sessions'

const LAST_BYTES = 200_000

const subAgent = fields(
  { address: text, title: text, partOf: text, state: oneOf('working', 'finished', 'stopped'), since: number },
  { kind: text, note: text },
)

export const about = 'The sub-agents one agent session started, newest first.'
export const output = fields({ agents: list(subAgent) })

const readDoing = async ({ path }: FoundSubAgent): Promise<string | undefined> =>
  latestDoing(conversationIn(await lastLines(path, LAST_BYTES), 'sub-agent'))

export default async ({ address, core, settings }: Asked<Settings>) => {
  const sessionId = sessionIdOf(address)
  const stored = await readSession(core, sessionId)
  const isGone = !stored || stateOf(stored.value) === 'gone'
  const files = await subAgentFiles(sessionId, settings.claudeFolder)

  const agents = await Promise.all(files.map(async file => {
    const state = stateOfSubAgent(file, isGone, nowInSeconds())
    const note = state === 'working' ? await readDoing(file) : undefined
    return toSubAgent(sessionId, file, state, note)
  }))
  return { agents }
}
