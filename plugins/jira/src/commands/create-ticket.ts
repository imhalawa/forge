import { type Asked, Problem } from '@imhalawa/forge-sdk'
import { fields, text } from '@imhalawa/forge-sdk/shapes'

import { jiraApi } from '../adapters/jira'
import type { NewTicket } from '../domain/ticket'
import { addressOf, isKey, keyOf } from '../domain/ticket-key'
import { ticketUrl } from '../domain/ticket-page'
import { written } from '../domain/shapes'
import type { Context, Settings } from '../settings'
import { keepTicket } from '../store/tickets'

export const about = 'Creates a ticket.'
export const input = fields({
  title: { ...text, title: 'Title', description: 'What has to be done' },
  project: { ...text, title: 'Project', description: 'The letters before the number, such as ACME' },
}, {
  text: { ...text, title: 'Description', description: 'You can leave this empty', format: 'multiline' },
  parent: { ...text, title: 'Inside ticket', description: 'Such as ACME-41, or empty' },
  type: { ...text, description: 'Issue type, such as Story.' },
})
export const output = written
export const forAgents = true

export default (asked: Asked<Settings, NewTicket>) => {
  const type = asked.input.type || asked.settings.defaultType
  return createInJira(asked, { ...asked.input, type })
}

const createInJira = async (context: Context, ticket: NewTicket) => {
  const parent = ticket.parent && (keyOf(ticket.parent) ?? ticket.parent)
  const answer = await jiraApi(context.settings).create({ ...ticket, parent })
  const { key } = answer as { key?: string }
  if (!key || !isKey(key)) throw new Problem('unknown-outcome', 'Jira did not return the new ticket\'s key. Check '
    + 'Jira before you try again.')

  const url = ticketUrl(context.settings.site, key)
  const created = { key, title: ticket.title, status: '', category: '', type: ticket.type, isEpic: false, parent, url }
  await keepTicket(context, created)
  return { address: addressOf(key), url }
}
