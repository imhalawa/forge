import { useSyncExternalStore } from 'react'

import type { Contributions } from '../domain/contributions'
import { sectionsIn } from '../domain/left-pane'
import { paneOpeners, titleKey } from '../domain/module-views'
import type { Layout } from '../domain/shell'
import { slims } from '../domain/shell-stores'
import { useShared } from './use-kept'
import { useMedia } from './use-media'
import { usePane } from './use-pane'
import { useRightPane } from './use-right-pane'
import { useToldTitle } from './use-told-title'

const WIDTH = 420
const STACKED = '(max-width: 1099px)'

type Opened = { address: string; on?: string; focus?: number }
type Here = { layout: Layout; scope?: string; address?: string; isRead: boolean }
type Hooks = { onShown: () => void; onTalk: () => void }

export const useChatPane = (added: Contributions, { layout, scope, address, isRead }: Here, hooks: Hooks) => {
  const [isOpen, setIsOpen] = useShared('chat-open', false)
  const [, setOpened] = useShared<Opened | undefined>('context:opened', undefined)
  const pane = usePane('chat', WIDTH)
  const right = useRightPane(added)
  const isStacked = useMedia(STACKED)
  const isOver = isStacked || layout !== 'page'
  const isMissing = isRead && right.tabs.length === 0
  const shownView = right.container && sectionsIn(right.container.key, added.views)[0]
  const isSlim = useSyncExternalStore(slims.subscribe, () => !!shownView && slims.get(shownView.key) === true)
  const name = useToldTitle(right.lead && titleKey(right.lead.key, address), '')

  const show = (isShown: boolean) => {
    setIsOpen(isShown)
    if (isShown) hooks.onShown()
    if (isShown || !isOver) pane.hide(!isShown)
  }
  const openContainer = (key: string) => {
    right.choose(key)
    show(true)
  }
  const openerOf = (wanted: string) => paneOpeners(added.views, added.containers, wanted)[0]
  const talk = (wanted: string, focus?: number) => {
    const view = openerOf(wanted)
    if (!view?.in) return
    setOpened({ address: wanted, on: scope, focus })
    hooks.onTalk()
    openContainer(view.in)
  }

  return {
    right, pane, isOpen, isOver, isMissing, isSlim, name, show, openContainer, talk,
    canTalk: (wanted: string) => openerOf(wanted) !== undefined,
    close: () => setIsOpen(false),
    isShown: isOver ? isOpen : !pane.isHidden && !isMissing,
    isDocked: layout === 'page' && !isStacked && !pane.isHidden && !isMissing,
    openLead: () => { if (right.tabs[0]) openContainer(right.tabs[0].key) },
  }
}
