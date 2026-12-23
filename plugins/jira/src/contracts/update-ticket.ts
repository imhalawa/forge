import { type Asked, Problem } from '@imhalawa/forge-sdk'

import { jiraApi } from '../adapters/jira-connection'
import type { Ticket, TicketChange } from '../domain/ticket'
import { addressOf, requiredKey } from '../domain/ticket-key'
import { ticketUrl } from '../domain/ticket-page'
import type { Context, Settings } from '../settings'
import { keepTicket, TICKETS } from '../store/tickets'

export const updateTicket = (asked: Asked<Settings, TicketChange>) =>
  updateInJira(asked, requiredKey(asked.address), asked.input)

const updateInJira = async (context: Context, key: string, change: TicketChange) => {
  if (!change.title && !change.text) throw new Problem('invalid-input', 'Give a new title or a new text.')
  await jiraApi(context).update(key, change)

  const stored = await context.core.get<Ticket>(TICKETS, key)
  if (stored && change.title) await keepTicket(context, { ...stored.value, title: change.title })
  return { address: addressOf(key), url: stored?.value.url ?? ticketUrl(context.settings.site, key) }
}
