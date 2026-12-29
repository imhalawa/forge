import type { View } from '@imhalawa/forge-sdk/contributes'
import { useCallback } from 'react'

import type { Added } from '../domain/contributions'
import { sectionsIn } from '../domain/left-pane'
import { heads } from '../domain/shell-stores'
import type { useRightPane } from '../hooks/use-right-pane'
import { PaneClose } from '../molecules/pane-close'
import { TabRow } from '../molecules/tab-row'
import { ModuleView } from './module-view'
import { type ContainerProps, ViewContainer } from './view-container'

type FilledProps = { view: Added<View>; title: string; address?: string; onClose?: () => void }

const Filled = ({ view, title, address, onClose }: FilledProps) => {
  const slot = useCallback((element: HTMLDivElement | null) => heads.set(view.key, element ?? undefined), [view.key])
  return (
    <div className="filled-view">
      <header className="filled-head" data-closable={onClose && true}>
        <div className="head-slot" ref={slot} />
        <PaneClose name={`the ${title.toLowerCase()}`} onClose={onClose} />
      </header>
      <ModuleView view={view} address={address} />
    </div>
  )
}

type Props = {
  right: ReturnType<typeof useRightPane>
  contained: Omit<ContainerProps, 'container' | 'onClose'>
  onClose?: () => void
}

export const RightPane = ({ right, contained, onClose }: Props) => {
  const { container, tabs, chosen, choose } = right
  if (!container) return null
  const [only, ...others] = sectionsIn(container.key, contained.views)
  const isFilled = only?.module !== undefined && others.length === 0

  return (
    <aside className="chat" aria-label={container.title}>
      {tabs.length > 1 && <TabRow tabs={tabs} chosen={chosen} onTab={choose} />}
      {isFilled
        ? <Filled key={only.key} view={only} title={container.title} address={contained.address} onClose={onClose} />
        : <ViewContainer {...contained} container={container} onClose={onClose} className="view-container" />}
    </aside>
  )
}
