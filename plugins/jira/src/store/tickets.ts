import { fetchTickets } from '../adapters/ticket-reader'
import { stageOf } from '../domain/stage'
import type { Ticket } from '../domain/ticket'
import { addressOf } from '../domain/ticket-key'
import type { Context } from '../settings'

export const TICKETS = 'work'

export const keepTicket = async ({ core, settings }: Context, item: Ticket): Promise<void> => {
  const stored = await core.get<Ticket>(TICKETS, item.key)
  if (stored && Bun.deepEquals(stored.value, item)) return

  await core.put(TICKETS, item.key, item)
  const text = `${item.key} ${item.title} changed`
  const data = { status: item.status, stage: stageOf(item, settings), text }
  await core.publish({ name: 'ticket-updated', address: addressOf(item.key), data })
}

export const lookUpTicket = async (context: Context, key: string): Promise<Ticket | undefined> => {
  const stored = await context.core.get<Ticket>(TICKETS, key)
  if (stored) return stored.value

  const items = await fetchTickets(context, [key])
  const item = items.find(found => found.key === key)
  if (item) await keepTicket(context, item)
  return item
}
