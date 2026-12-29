import { type Asked, Problem } from '@imhalawa/forge-sdk'
import { fields, text } from '@imhalawa/forge-sdk/shapes'

import { jiraApi } from '../adapters/jira'
import type { Ticket, TicketChange } from '../domain/ticket'
import { addressOf, requiredKey } from '../domain/ticket-key'
import { ticketUrl } from '../domain/ticket-page'
import { written } from '../domain/shapes'
import type { Context, Settings } from '../settings'
import { keepTicket, TICKETS } from '../store/tickets'

export const about = 'Changes the title or description of a ticket.'
export const input = fields({}, { title: text, text })
export const output = written

export default (asked: Asked<Settings, TicketChange>) =>
  updateInJira(asked, requiredKey(asked.address), asked.input)

const updateInJira = async (context: Context, key: string, change: TicketChange) => {
  if (!change.title && !change.text) throw new Problem('invalid-input', 'Provide a new title or description.')
  await jiraApi(context.settings).update(key, change)

  const stored = await context.core.get<Ticket>(TICKETS, key)
  if (stored && change.title) await keepTicket(context, { ...stored.value, title: change.title })
  return { address: addressOf(key), url: stored?.value.url ?? ticketUrl(context.settings.site, key) }
}
