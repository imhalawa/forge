import { logProblem, Problem, runSafely } from '@imhalawa/forge-sdk'

import { isSetUp } from '../adapters/jira'
import { fetchTickets } from '../adapters/ticket-reader'
import { Turns } from '../domain/search-turns'
import { stageOf } from '../domain/stage'
import type { Ticket } from '../domain/ticket'
import { keyOf } from '../domain/ticket-key'
import { deliveryLinks, familyLinks, type Found } from '../domain/ticket-links'
import type { Context } from '../settings'
import { keepTicket, TICKETS } from '../store/tickets'

export const everySeconds = 60

const PLUGIN_ID = 'jira'
const KEYS_PER_READ = 50
const KEYS_PER_SEARCH = 20

const searchTurns = new Turns(KEYS_PER_SEARCH)

const inGroups = <Item>(items: Item[], size: number): Item[][] => {
  const count = Math.ceil(items.length / size)
  return Array.from({ length: count }, (_, index) => items.slice(index * size, (index + 1) * size))
}

const knownKeys = async ({ core }: Context): Promise<string[]> => {
  const documents = await core.list<Ticket>(TICKETS)
  const links = await core.links()
  const linked = links.flatMap(link => [keyOf(link.from), keyOf(link.to)])

  const keys = [...linked, ...documents.map(document => document.key)]
  return [...new Set(keys.filter(key => key !== undefined))]
}

const readGroup = async (context: Context, keys: string[]): Promise<Ticket[]> => {
  try {
    return await fetchTickets(context, keys)
  } catch (error) {
    const isOneBadKey = error instanceof Problem && error.code === 'invalid-input' && keys.length > 1
    if (!isOneBadKey) throw error
  }

  const items: Ticket[] = []
  for (const key of keys) {
    try {
      items.push(...(await fetchTickets(context, [key])))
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

const readDeliveries = async (context: Context, items: Ticket[]): Promise<void> => {
  const open = items.filter(item => stageOf(item, context.settings) !== 'done')
  const keys = searchTurns.next(open.map(item => item.key))
  if (keys.length === 0) return

  await runSafely(async () => {
    const { found } = await context.core.request<{ found: Found[] }>('find-changes', { input: { keys } })
    const own = await ownLinks(context)
    await context.core.commit(deliveryLinks(keys, found, own))
  })
}

export default async (context: Context): Promise<void> => {
  if (!isSetUp(context.settings)) return

  const keys = await knownKeys(context)
  if (keys.length === 0) return

  const byKey = new Map<string, Ticket>()
  for (const group of inGroups(keys, KEYS_PER_READ)) {
    const items = await readGroup(context, group)
    for (const item of items) byKey.set(item.key, item)
  }
  const items = [...byKey.values()]
  for (const item of items) await keepTicket(context, item)

  const own = await ownLinks(context)
  await context.core.commit(familyLinks(items, own))

  await readDeliveries(context, items)
}
