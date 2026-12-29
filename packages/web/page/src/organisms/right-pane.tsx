import type { ComponentProps } from 'react'

import type { useRightPane } from '../hooks/use-right-pane'
import { TabRow } from '../molecules/tab-row'
import { ChatPane } from './chat-pane'
import { type ContainerProps, ViewContainer } from './view-container'

type Props = Omit<ComponentProps<typeof ChatPane>, 'tabs'> & {
  right: ReturnType<typeof useRightPane>
  contained: Omit<ContainerProps, 'container' | 'onClose'>
}

export const RightPane = ({ right, contained, ...chat }: Props) => {
  const tabs = right.tabs.length > 1
    && <TabRow tabs={right.tabs} chosen={right.chosen} onTab={right.choose} />
  if (!right.container) return <ChatPane {...chat} tabs={tabs} />
  return (
    <aside className="chat" aria-label={right.container.title}>
      {tabs}
      <ViewContainer {...contained} container={right.container} onClose={chat.onClose} className="view-container" />
    </aside>
  )
}
