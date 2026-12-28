import { titleIn } from './item-name'
import type { ViewTab } from './manifest-facts'
import { partShown } from './needs'
import { HOME, type OpenPage, taskHash } from './open-pages'
import { folderOf } from './plugin-needs'
import { taskWith, type WorkItem } from './work-item'

export type Route = { page: string; name?: string; item?: string }

export type Place = { current: string; task?: WorkItem; part?: WorkItem; page?: OpenPage }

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

export const placeAt = (route: Route, tasks: WorkItem[], views: ViewTab[]): Place => {
  const { page, name = '' } = route
  const hash = name ? `#/${page}/${encodeURIComponent(name)}` : `#/${page}`

  if (page === 'work') return workPlace(route, tasks)
  if (page === 'plugins') return { current: page, page: { hash, title: 'Plugins', icon: 'plugins' } }
  if (page === 'notices') return { current: page, page: { hash, title: 'News', icon: 'notices' } }
  if (page === 'review') {
    return { current: page, page: { hash, title: `Review ${lastStepOf(folderOf(name))}`, icon: 'review' } }
  }
  if (page === 'view') {
    const view = views.find(({ address }) => address === name)
    return { current: name, page: view && { hash, title: view.title, icon: 'view' } }
  }
  return page === 'open' ? { current: page } : { current: 'home', page: HOME }
}
