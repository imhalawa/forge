import type { EngineInterface } from 'claude-code'

import { act, addressOf } from '../adapters/core-client'
import { startedSession } from '../domain/started-session'

export async function nestStarted($: EngineInterface, tool: string, output: string | undefined): Promise<void> {
  const started = startedSession(tool, output)
  if (!started) return
  await act($, 'nest-session', started, { partOf: addressOf(await $.session.id()) })
}
