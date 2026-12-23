import { type PluginContext, runSafely } from '@imhalawa/forge-sdk'

import type { RunRecord } from '../domain/run'
import type { Settings } from '../settings'
import { followRun } from '../store/followed-runs'

export const everySeconds = 60

export default async (context: PluginContext<Settings>): Promise<void> => {
  const documents = await context.core.list<RunRecord>('runs')
  for (const { key, value } of documents) await runSafely(() => followRun(context, key, value))
}
