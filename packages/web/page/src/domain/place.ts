import type { View } from '@imhalawa/forge-sdk/contributes'

import type { Added } from './contributions'
import { hashOf, titleKey, viewAt, type PageView } from './module-views'
import type { OpenPage } from './open-pages'

export type Route = { page: string; name?: string; item?: string }

export type Place = {
  current: string
  page?: OpenPage
  view?: Added<View>
  address?: string
  item?: string
}

export const NOWHERE = 'nowhere'

export const isOnAddress = ({ address, view }: Place): boolean => address !== undefined && !!view?.hides?.length

export const closesBottom = (place: Place): boolean => place.view?.hides?.includes('bottom') ?? false

const viewPlace = ({ view, address, item }: PageView): Place => {
  const { key, title, icon, tabbed } = view
  const tab = tabbed && address
    ? { hash: hashOf(view, address), title, icon, titleKey: titleKey(key, address) }
    : undefined
  return { current: key, view, address, item, page: tab }
}

export const placeAt = (route: Route, views: Added<View>[] = []): Place => {
  const { page, name = '', item } = route
  const found = viewAt(views, page, route.name, item)
  if (found) return viewPlace(found)

  if (page === 'view') return { current: name }
  return { current: ['home', 'plugins', 'open'].includes(page) ? page : NOWHERE }
}
