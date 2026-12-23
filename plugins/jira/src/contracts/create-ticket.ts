import { type Asked, Problem } from '@imhalawa/forge-sdk'

import { answerOf } from '../adapters/jira-answers'
import { jiraApi } from '../adapters/jira-connection'
import type { NewTicket } from '../domain/ticket'
import { addressOf, isKey, keyOf } from '../domain/ticket-key'
import { ticketUrl } from '../domain/ticket-page'
import type { Context, Settings } from '../settings'
import { keepTicket } from '../store/tickets'

export const createTicket = (asked: Asked<Settings, NewTicket>) => {
  const type = asked.input.type || asked.settings.defaultType
  return createInJira(asked, { ...asked.input, type })
}

const createInJira = async (context: Context, ticket: NewTicket) => {
  const parent = ticket.parent && (keyOf(ticket.parent) ?? ticket.parent)
  const answer = await jiraApi(context).create({ ...ticket, parent })
  const { key } = answerOf(answer, 'unknown-outcome') as { key?: string }
  if (!key || !isKey(key)) throw new Problem('unknown-outcome', 'Jira did not name the new ticket. Look in Jira.')

  const url = ticketUrl(context.settings.site, key)
  const created = { key, title: ticket.title, status: '', category: '', type: ticket.type, isEpic: false, parent, url }
  await keepTicket(context, created)
  return { address: addressOf(key), url }
}
