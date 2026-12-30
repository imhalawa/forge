import { type Asked, Problem } from '@imhalawa/forge-sdk'
import { fields, list, text } from '@imhalawa/forge-sdk/shapes'

import { listSessions } from '../adapters/background-sessions'
import { runnerFor } from '../adapters/claude-program'
import { chatAddressOf } from '../domain/session-address'
import type { Settings } from '../settings'
import { readSession } from '../store/sessions'

const NOT_IN_BACKGROUND = 'Only a background session opens here. Open this one where you started it.'
const SUB_AGENT = 'A sub-agent has no terminal of its own. Open the agent it is part of.'

export const about = 'The program that opens one agent session in a terminal.'
export const output = fields({ command: list(text) }, { folder: text })

export default async ({ address, core, settings }: Asked<Settings>) => {
  const { sessionId, subAgentId } = chatAddressOf(address)
  if (subAgentId) throw new Problem('refused', SUB_AGENT)
  const listed = await listSessions(runnerFor(settings.program))
  const id = listed.find(session => session.sessionId === sessionId)?.id
  if (!id) throw new Problem('refused', NOT_IN_BACKGROUND)
  const folder = (await readSession(core, sessionId))?.value.folder
  const command = [settings.program, 'attach', id]
  return folder ? { command, folder } : { command }
}
