import type { View } from '@imhalawa/forge-sdk/contributes'

import type { Added } from './contributions'
import { titleIn } from './item-name'
import { hashOf, titleKey, viewAt, type PageView } from './module-views'
import { partShown } from './needs'
import { type OpenPage, taskHash } from './open-pages'
import { folderOf } from './plugin-needs'
import { taskWith, type WorkItem } from './work-item'

export type Route = { page: string; name?: string; item?: string }

export type Place = {
  current: string
  task?: WorkItem
  part?: WorkItem
  page?: OpenPage
  view?: Added<View>
  address?: string
}

const lastStepOf = (path: string): string => path.split('/').filter(Boolean).at(-1) ?? path

const workPlace = ({ name, item }: Route, tasks: WorkItem[]): Place => {
  const task = name === undefined ? tasks[0] : taskWith(tasks, name)
  if (!task) {
    const page: OpenPage | undefined = name ? { hash: taskHash(name), title: name, icon: 'work' } : undefined
    return { current: 'work', page }
  }

  const page: OpenPage = { hash: taskHash(task.address), title: titleIn(task.node.label), icon: 'work' }
  return { current: 'work', task, part: partShown(task, item ?? name), page }
}

const viewPlace = ({ view, address }: PageView): Place => {
  const { key, title, icon, tabbed } = view
  const tab = tabbed && address
    ? { hash: hashOf(view, address), title, icon, titleKey: titleKey(key, address) }
    : undefined
  return { current: key, view, address, page: tab }
}

export const placeAt = (route: Route, tasks: WorkItem[], views: Added<View>[] = []): Place => {
  const { page, name = '', item } = route
  const found = viewAt(views, page, route.name, item)
  if (found) return viewPlace(found)
  const hash = name ? `#/${page}/${encodeURIComponent(name)}` : `#/${page}`

  if (page === 'work') return workPlace(route, tasks)
  if (page === 'review') {
    return { current: page, page: { hash, title: `Review ${lastStepOf(folderOf(name))}`, icon: 'review' } }
  }
  if (page === 'view') return { current: name }
  return { current: ['plugins', 'open'].includes(page) ? page : 'home' }
}
