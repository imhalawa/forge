import type { Family, Ticket } from '../domain/ticket'
import type { Context } from '../settings'
import { jiraApi } from './jira'
import { ticketsIn } from './jira-issues'

const jqlFor = ({ keys, parents }: Family): string => {
  const byKey = keys.length > 0 ? [`key in (${keys.join(', ')})`] : []
  const byParent = parents.length > 0 ? [`parent in (${parents.join(', ')})`] : []
  return [...byKey, ...byParent].join(' OR ')
}

const searchJira = async ({ settings }: Context, jql: string): Promise<Ticket[]> => {
  const answer = await jiraApi(settings).search(jql)
  return ticketsIn(answer, settings.site)
}

const findFamily = (context: Context, family: Family): Promise<Ticket[]> => searchJira(context, jqlFor(family))

export const fetchTickets = async (context: Context, keys: string[]): Promise<Ticket[]> => {
  const first = await findFamily(context, { keys, parents: keys })
  const epics = first.filter(item => item.isEpic).map(item => item.key)
  const stories = first.filter(item => epics.includes(item.parent ?? '')).map(item => item.key)
  const second = stories.length > 0 ? await findFamily(context, { keys: [], parents: stories }) : []

  const byKey = new Map([...first, ...second].map(item => [item.key, item]))
  return [...byKey.values()]
}

export const searchTickets = (context: Context, text: string): Promise<Ticket[]> => {
  const escaped = JSON.stringify(text)
  return searchJira(context, `text ~ ${escaped}`)
}
