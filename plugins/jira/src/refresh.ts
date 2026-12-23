import { logProblem, Problem, runSafely, type PluginContext } from '../../../packages/sdk/src'
import { COLLECTION, keep } from './cache'
import { keyOf } from './keys'
import { deliveryLinks, familyLinks, type Found } from './links'
import { stageOf } from './stage'
import { readTickets } from './tickets'
import { Turns } from './turns'
import type { Settings, WorkItem } from './types'

const PLUGIN_ID = 'jira'
const KEYS_PER_READ = 50
const KEYS_PER_SEARCH = 20

type Context = PluginContext<Settings>

const searchTurns = new Turns(KEYS_PER_SEARCH)

const inGroups = <Item>(items: Item[], size: number): Item[][] => {
  const count = Math.ceil(items.length / size)
  return Array.from({ length: count }, (_, index) => items.slice(index * size, (index + 1) * size))
}

const knownKeys = async ({ core }: Context): Promise<string[]> => {
  const documents = await core.list<WorkItem>(COLLECTION)
  const links = await core.links()
  const linked = links.flatMap(link => [keyOf(link.from), keyOf(link.to)])

  const keys = [...linked, ...documents.map(document => document.key)]
  return [...new Set(keys.filter(key => key !== undefined))]
}

const readGroup = async (context: Context, keys: string[]): Promise<WorkItem[]> => {
  try {
    return await readTickets(context, keys)
  } catch (error) {
    const isOneBadKey = error instanceof Problem && error.code === 'invalid-input' && keys.length > 1
    if (!isOneBadKey) throw error
  }

  const items: WorkItem[] = []
  for (const key of keys) {
    try {
      items.push(...(await readTickets(context, [key])))
    } catch (error) {
      logProblem(error)
    }
  }
  return items
}

const ownLinks = async ({ core }: Context) => {
  const links = await core.links()
  return links.filter(link => link.by === PLUGIN_ID)
}

const readDeliveries = async (context: Context, items: WorkItem[]): Promise<void> => {
  const open = items.filter(item => stageOf(item, context.settings) !== 'done')
  const keys = searchTurns.next(open.map(item => item.key))
  if (keys.length === 0) return

  await runSafely(async () => {
    const { found } = await context.core.request<{ found: Found[] }>('change.find@1', { input: { keys } })
    const own = await ownLinks(context)
    await context.core.commit(deliveryLinks(keys, found, own))
  })
}

export const refresh = async (context: Context): Promise<void> => {
  const keys = await knownKeys(context)
  if (keys.length === 0) return

  const byKey = new Map<string, WorkItem>()
  for (const group of inGroups(keys, KEYS_PER_READ)) {
    const items = await readGroup(context, group)
    for (const item of items) byKey.set(item.key, item)
  }
  const items = [...byKey.values()]
  for (const item of items) await keep(context, item)

  const own = await ownLinks(context)
  await context.core.commit(familyLinks(items, own))

  await readDeliveries(context, items)
}
