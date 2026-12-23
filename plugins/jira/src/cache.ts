import type { PluginContext } from '../../../packages/sdk/src'
import { addressOf } from './keys'
import { stageOf } from './stage'
import { readTickets } from './tickets'
import type { Settings, WorkItem } from './types'

export const COLLECTION = 'work'

type Context = PluginContext<Settings>

export const keep = async ({ core, settings }: Context, item: WorkItem): Promise<void> => {
  const stored = await core.get<WorkItem>(COLLECTION, item.key)
  if (stored && Bun.deepEquals(stored.value, item)) return

  await core.put(COLLECTION, item.key, item)
  const data = { status: item.status, stage: stageOf(item, settings) }
  await core.publish({ name: 'ticket-updated', address: addressOf(item.key), data })
}

export const lookUp = async (context: Context, key: string): Promise<WorkItem | undefined> => {
  const stored = await context.core.get<WorkItem>(COLLECTION, key)
  if (stored) return stored.value

  const items = await readTickets(context, [key])
  const item = items.find(found => found.key === key)
  if (item) await keep(context, item)
  return item
}
