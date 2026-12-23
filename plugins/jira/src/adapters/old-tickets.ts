import { readOldStore } from '@imhalawa/forge-sdk'

import type { Family, Ticket } from '../domain/ticket'
import { isKey } from '../domain/ticket-key'
import { ticketUrl } from '../domain/ticket-page'
import type { Settings } from '../settings'

type OldItem = {
  key: string
  summary?: string
  type?: string
  status?: string
  category?: string
  parent?: string
}

const EPIC_TYPE = 'epic'
const SELECT_ITEMS = 'select item from jira_items'
const SELECT_SOURCE = 'select value from jira_source where name = ?'

const oldSetting = (name: string): unknown => {
  const [row] = readOldStore<{ value: string }>(SELECT_SOURCE, name)
  return row ? JSON.parse(row.value) : undefined
}

export const oldSite = (): string => {
  const site = oldSetting('site')
  return typeof site === 'string' ? site : ''
}

export const oldSource = (): { server?: string; cloudId?: string } =>
  (oldSetting('source') ?? {}) as { server?: string; cloudId?: string }

const fromOldItem = (item: OldItem, site: string): Ticket => ({
  key: item.key,
  title: item.summary ?? '',
  status: item.status ?? '',
  category: item.category ?? '',
  type: item.type ?? '',
  isEpic: item.type === EPIC_TYPE,
  parent: item.parent,
  url: ticketUrl(site, item.key),
})

export const allOldTickets = (settings: Settings): Ticket[] => {
  const site = settings.site || oldSite()
  const rows = readOldStore<{ item: string }>(SELECT_ITEMS)
  const items = rows.map(row => JSON.parse(row.item) as OldItem)
  return items.filter(item => isKey(item.key)).map(item => fromOldItem(item, site))
}

export const oldFamily = (settings: Settings, { keys, parents }: Family): Ticket[] =>
  allOldTickets(settings).filter(item => keys.includes(item.key) || parents.includes(item.parent ?? ''))
