import { useEffect } from 'react'

import type { Contributions } from '../domain/contributions'
import { DOCKS } from '../domain/left-pane'
import type { Place, Route } from '../domain/place'
import { useKept, useShared } from './use-kept'
import { useLeftContainer } from './use-left-container'
import type { ReviewLayout } from './use-review-layout'

type Page = { route: Route; place: Place; added: Contributions }
type Screen = { layout: ReviewLayout; isStacked: boolean; onOpenOver: () => void }

export const useLeftSide = ({ route, place, added }: Page, { layout, isStacked, onOpenOver }: Screen) => {
  const { shown, container, keep } = useLeftContainer(place.current, added)
  const [isTreeShown, setIsTreeShown] = useKept('tree-shown', true)
  const [isOpen, setIsOpen] = useShared('left-open', false)
  const dock = !isStacked && layout === 'page' ? DOCKS[place.current] : undefined
  const isBeside = isTreeShown && (place.current !== 'review' || dock !== undefined)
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
    if (dock) location.hash = '#/home'
  }
  const toggle = { isShown: isStacked ? isOpen : isTreeShown, flip, name: dock?.name ?? container?.title }

  return {
    container, dock, isShown, show, toggle,
    ribbonShown: isShown && !dock ? shown : undefined,
    isDocked: isTreeShown && !isStacked,
    isOver: isStacked && isOpen,
    close: isStacked ? () => setIsOpen(false) : undefined,
    hide: () => setIsOpen(false),
  }
}
