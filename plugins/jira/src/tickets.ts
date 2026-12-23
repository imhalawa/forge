import type { PluginContext } from '../../../packages/sdk/src'
import { jiraApi } from './api'
import { workItemsIn } from './issues'
import { allOldItems, oldFamily, oldSite } from './old-tickets'
import type { Family, Settings, WorkItem } from './types'

type Context = PluginContext<Settings>

const jqlFor = ({ keys, parents }: Family): string => {
  const byKey = keys.length > 0 ? [`key in (${keys.join(', ')})`] : []
  const byParent = parents.length > 0 ? [`parent in (${parents.join(', ')})`] : []
  return [...byKey, ...byParent].join(' OR ')
}

const searchJira = async (context: Context, jql: string): Promise<WorkItem[]> => {
  const answer = await jiraApi(context).search(jql)
  const site = context.settings.site || oldSite()
  return workItemsIn(answer, site)
}

const findFamily = async (context: Context, family: Family): Promise<WorkItem[]> => {
  if (context.settings.source === 'old-store') return oldFamily(context.settings, family)
  return searchJira(context, jqlFor(family))
}

export const readTickets = async (context: Context, keys: string[]): Promise<WorkItem[]> => {
  const first = await findFamily(context, { keys, parents: keys })
  const epics = first.filter(item => item.isEpic).map(item => item.key)
  const stories = first.filter(item => epics.includes(item.parent ?? '')).map(item => item.key)
  const second = stories.length > 0 ? await findFamily(context, { keys: [], parents: stories }) : []

  const byKey = new Map([...first, ...second].map(item => [item.key, item]))
  return [...byKey.values()]
}

export const searchText = async (context: Context, text: string): Promise<WorkItem[]> => {
  if (context.settings.source === 'old-store') {
    const wanted = text.toLowerCase()
    const items = allOldItems(context.settings)
    return items.filter(item => `${item.key} ${item.title}`.toLowerCase().includes(wanted))
  }
  const escaped = JSON.stringify(text)
  return searchJira(context, `text ~ ${escaped}`)
}
