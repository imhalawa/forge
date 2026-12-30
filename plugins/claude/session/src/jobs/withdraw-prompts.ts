import type { EngineInterface } from 'claude-code'

import { act, addressOf } from '../adapters/core-client'
import { argumentsOf } from './report-tool-use'

const ANSWERED_BY_NAME: readonly string[] = ['AskUserQuestion', 'ExitPlanMode']

async function withdraw($: EngineInterface, which: object): Promise<void> {
  const session = await $.session.id()
  await act($, 'withdraw-session-prompts', addressOf(session), { session, ...which })
}

export function withdrawRun($: EngineInterface, call: Record<string, unknown>): Promise<void> {
  const tool = String(call.tool)
  const input = ANSWERED_BY_NAME.includes(tool) ? undefined : argumentsOf(call)
  return withdraw($, { tool, ...(input && { input }) })
}

export function withdrawAll($: EngineInterface): Promise<void> {
  return withdraw($, {})
}
