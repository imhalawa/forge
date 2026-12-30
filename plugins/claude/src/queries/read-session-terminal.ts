import { type Asked, Problem } from '@imhalawa/forge-sdk'
import { fields, list, text } from '@imhalawa/forge-sdk/shapes'

import { isFolder, listSessions } from '../adapters/background-sessions'
import { runnerFor } from '../adapters/claude-program'
import { pathOf, startingFolderIn } from '../adapters/session-file'
import { chatAddressOf } from '../domain/session-address'
import type { Settings } from '../settings'
import { readSession } from '../store/sessions'

const RUNNING_ELSEWHERE = 'This agent runs in your own terminal. Run /bg there to open it here.'
const NOT_SAVED = 'Claude Code kept no conversation for this agent.'
const SUB_AGENT = 'A sub-agent has no terminal of its own. Open the agent it is part of.'

export const about = 'The program that opens one agent session in a terminal.'
export const output = fields({ command: list(text) }, { folder: text })

export default async ({ address, core, settings }: Asked<Settings>) => {
  const { sessionId, subAgentId } = chatAddressOf(address)
  if (subAgentId) throw new Problem('refused', SUB_AGENT)
  const listed = await listSessions(runnerFor(settings.program))
  const running = listed.find(session => session.sessionId === sessionId)
  if (running?.id) {
    const folder = (await readSession(core, sessionId))?.value.folder
    const command = [settings.program, 'attach', running.id]
    return folder ? { command, folder } : { command }
  }
  if (running?.pid !== undefined) throw new Problem('refused', RUNNING_ELSEWHERE)

  const transcript = await pathOf({ sessionId }, settings.claudeFolder)
  const folder = transcript ? await startingFolderIn(transcript) : undefined
  if (!folder || !isFolder(folder)) throw new Problem('refused', NOT_SAVED)
  return { command: [settings.program, '--resume', sessionId], folder }
}
