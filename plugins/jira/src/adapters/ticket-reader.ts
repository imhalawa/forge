import type { Family, Ticket } from '../domain/ticket'
import type { Context } from '../settings'
import { jiraApi } from './jira-connection'
import { ticketsIn } from './jira-issues'
import { allOldTickets, oldFamily, oldSite } from './old-tickets'

const jqlFor = ({ keys, parents }: Family): string => {
  const byKey = keys.length > 0 ? [`key in (${keys.join(', ')})`] : []
  const byParent = parents.length > 0 ? [`parent in (${parents.join(', ')})`] : []
  return [...byKey, ...byParent].join(' OR ')
}

const searchJira = async (context: Context, jql: string): Promise<Ticket[]> => {
  const answer = await jiraApi(context).search(jql)
  const site = context.settings.site || oldSite()
  return ticketsIn(answer, site)
}

const findFamily = async (context: Context, family: Family): Promise<Ticket[]> => {
  if (context.settings.source === 'old-store') return oldFamily(context.settings, family)
  return searchJira(context, jqlFor(family))
}

export const fetchTickets = async (context: Context, keys: string[]): Promise<Ticket[]> => {
  const first = await findFamily(context, { keys, parents: keys })
  const epics = first.filter(item => item.isEpic).map(item => item.key)
  const stories = first.filter(item => epics.includes(item.parent ?? '')).map(item => item.key)
  const second = stories.length > 0 ? await findFamily(context, { keys: [], parents: stories }) : []

  const byKey = new Map([...first, ...second].map(item => [item.key, item]))
  return [...byKey.values()]
}

export const searchTickets = async (context: Context, text: string): Promise<Ticket[]> => {
  if (context.settings.source === 'old-store') {
    const wanted = text.toLowerCase()
    const items = allOldTickets(context.settings)
    return items.filter(item => `${item.key} ${item.title}`.toLowerCase().includes(wanted))
  }
  const escaped = JSON.stringify(text)
  return searchJira(context, `text ~ ${escaped}`)
}
