import { useEffect } from 'react'

import type { Contributions } from '../domain/contributions'
import { dockOf, pageContainer } from '../domain/left-pane'
import type { Place, Route } from '../domain/place'
import type { PluginOverview } from '../domain/plugin'
import { reviewerIn } from '../domain/plugin-needs'
import { useKept, useShared } from './use-kept'
import { useLeftContainer } from './use-left-container'
import type { ReviewLayout } from './use-review-layout'

type Page = { route: Route; place: Place; added: Contributions; plugins?: PluginOverview[] }
type Screen = { layout: ReviewLayout; isStacked: boolean; onOpenOver: () => void }

export const useLeftSide = ({ route, place, added, plugins }: Page, { layout, isStacked, onOpenOver }: Screen) => {
  const isWide = !isStacked && layout === 'page'
  const owned = isWide ? pageContainer(place.current, added) : undefined
  const { shown, container, keep } = useLeftContainer(place.current, added, owned)
  const isOwnPage = place.current === 'review' || place.view !== undefined
  const [isTreeShown, setIsTreeShown] = useKept('tree-shown', true)
  const [isOpen, setIsOpen] = useShared('left-open', false)
  const dock = isWide ? dockOf(place.current, !!plugins && !reviewerIn(plugins)) : undefined
  const isBeside = isTreeShown && (!isOwnPage || layout === 'page')
  const isShown = isStacked ? isOpen : isBeside

  useEffect(() => setIsOpen(false), [route.page, route.name, route.item, setIsOpen])

  const open = (isWanted: boolean) => {
    setIsOpen(isWanted)
    if (isWanted) onOpenOver()
  }
  const flip = isStacked ? open : setIsTreeShown
  const show = (key: string) => {
    keep(key)
    flip(true)
    if (dock || owned) location.hash = '#/home'
  }
  const toggle = { isShown: isStacked ? isOpen : isTreeShown, flip, name: dock?.name ?? container?.title }

  return {
    container, dock, isShown, show, toggle,
    ribbonShown: isShown && !dock && !owned ? shown : undefined,
    isDocked: isTreeShown && !isStacked,
    isOver: isStacked && isOpen,
    close: isStacked ? () => setIsOpen(false) : undefined,
    hide: () => setIsOpen(false),
  }
}
