import type { CoreEvent, PluginContext } from '../../../packages/sdk/src'
import { runnerOf } from './commands'
import { recordRun } from './record'
import type { Settings } from './types'

type ToolUse = {
  input?: { command?: string }
  folder?: string
  output?: string
  startedAt?: number
}

export const onToolUsed = async (event: CoreEvent, { core, settings }: PluginContext<Settings>): Promise<void> => {
  const { input, folder, output, startedAt } = event.data as ToolUse
  const command = input?.command
  if (!folder || !command || !runnerOf(command)) return

  await recordRun(core, { folder, command, output, startedAt }, settings.outcomes)
}
