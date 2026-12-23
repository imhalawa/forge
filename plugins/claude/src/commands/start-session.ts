import type { InputOf } from '@imhalawa/forge-catalog'
import { type Asked, Problem } from '@imhalawa/forge-sdk'

import { isFolder, startSession as startInBackground } from '../adapters/background-sessions'
import { type Doing, doing } from '../adapters/claude-program'
import { addressOf } from '../domain/session-address'
import type { Settings } from '../settings'
import { saveSession } from '../store/sessions'

export type Start = InputOf<'start-session'>

export const startNewSession = async ({ core, settings, run }: Doing, asked: Start): Promise<{ address: string }> => {
  if (!isFolder(asked.folder)) throw new Problem('refused', `There is no folder ${asked.folder}.`)

  const sessionId = await startInBackground(run, settings, asked)
  const { title, folder } = asked
  await saveSession(core, settings, sessionId, { state: 'working', title, folder })
  return { address: addressOf(sessionId) }
}

export default (asked: Asked<Settings, Start>) => startNewSession(doing(asked), asked.input)
