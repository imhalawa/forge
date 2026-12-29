import type { View } from '@imhalawa/forge-sdk/contributes'
import { titleIn } from '@imhalawa/forge-sdk/work/item-name'
import { partShown } from '@imhalawa/forge-sdk/work/needs'
import { taskHash, taskWith, type WorkItem } from '@imhalawa/forge-sdk/work/work-item'

import type { Added } from './contributions'
import { hashOf, titleKey, viewAt, type PageView } from './module-views'
import type { OpenPage } from './open-pages'

export type Route = { page: string; name?: string; item?: string }

export type Place = {
  current: string
  task?: WorkItem
  part?: WorkItem
  page?: OpenPage
  view?: Added<View>
  address?: string
  item?: string
}

export const isOnAddress = ({ address, view }: Place): boolean => address !== undefined && !!view?.hides?.length

export const closesBottom = (place: Place): boolean => place.view?.hides?.includes('bottom') ?? false

const workPlace = ({ name, item }: Route, tasks: WorkItem[]): Place => {
  const task = name === undefined ? tasks[0] : taskWith(tasks, name)
  if (!task) {
    const page: OpenPage | undefined = name ? { hash: taskHash(name), title: name, icon: 'work' } : undefined
    return { current: 'work', page }
  }

  const page: OpenPage = { hash: taskHash(task.address), title: titleIn(task.node.label), icon: 'work' }
  return { current: 'work', task, part: partShown(task, item ?? name), page }
}

const viewPlace = ({ view, address, item }: PageView): Place => {
  const { key, title, icon, tabbed } = view
  const tab = tabbed && address
    ? { hash: hashOf(view, address), title, icon, titleKey: titleKey(key, address) }
    : undefined
  return { current: key, view, address, item, page: tab }
}

export const placeAt = (route: Route, tasks: WorkItem[], views: Added<View>[] = []): Place => {
  const { page, name = '', item } = route
  const found = viewAt(views, page, route.name, item)
  if (found) return viewPlace(found)

  if (page === 'work') return workPlace(route, tasks)
  if (page === 'view') return { current: name }
  return { current: ['plugins', 'open'].includes(page) ? page : 'home' }
}
