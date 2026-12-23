import type { CoreEvent, PluginContext } from '@imhalawa/forge-sdk'

import { runnerOf } from '../domain/test-runner'
import type { Settings } from '../settings'
import { recordRun } from '../store/test-runs'

type ToolUse = {
  input?: { command?: string }
  folder?: string
  output?: string
  startedAt?: number
}

export const recordAgentTestRun = async (
  event: CoreEvent,
  { core, settings }: PluginContext<Settings>,
): Promise<void> => {
  const { input, folder, output, startedAt } = event.data as ToolUse
  const command = input?.command
  if (!folder || !command || !runnerOf(command)) return

  await recordRun(core, { folder, command, output, startedAt }, settings.outcomes)
}
