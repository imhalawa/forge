import { type Asked, Problem } from '@imhalawa/forge-sdk'
import { fields, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { isFolder, startSession as startInBackground } from '../adapters/background-sessions'
import { type Doing, doing } from '../adapters/claude-program'
import { addressOf } from '../domain/session-address'
import type { Settings } from '../settings'
import { saveSession } from '../store/sessions'

export const about = 'Starts an agent session in a folder.'
export const input = fields({
  title: { ...text, title: 'Name', description: 'How you find this chat again' },
  folder: { ...text, title: 'Folder', description: 'The full path, such as /Users/sam/acme-api' },
  brief: { ...text, title: 'What should it do?', description: 'The agent reads this first', format: 'multiline' },
})
export const output = fields({ address: text })
export const forAgents = true

export type Start = ValueOf<typeof input>

export const startNewSession = async ({ core, settings, run }: Doing, asked: Start): Promise<{ address: string }> => {
  if (!isFolder(asked.folder)) throw new Problem('refused', `The folder ${asked.folder} does not exist.`)

  const sessionId = await startInBackground(run, settings, asked)
  const { title, folder } = asked
  await saveSession(core, settings, sessionId, { state: 'working', title, folder })
  return { address: addressOf(sessionId) }
}

export default (asked: Asked<Settings, Start>) => startNewSession(doing(asked), asked.input)
