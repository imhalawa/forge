import { Accordion, AccordionHeader, AccordionItem, AccordionPanel } from '@fluentui/react-components'
import { PanelLeftContractRegular, PanelLeftExpandRegular } from '@fluentui/react-icons'
import type { View } from '@imhalawa/forge-sdk/contributes'
import type { ReactNode } from 'react'

import { PaneDivider } from '../atoms/pane-divider'
import type { Added } from '../domain/contributions'
import { pageContainer, sectionsIn } from '../domain/left-pane'
import { titleKey } from '../domain/module-views'
import type { HeaderAction, Layout } from '../domain/shell'
import { useKept, useShared } from '../hooks/use-kept'
import { useMedia } from '../hooks/use-media'
import { useAdded } from '../hooks/use-page-views'
import { useLeftPane } from '../hooks/use-pane'
import { PAGE_LAYOUT } from '../hooks/use-shell'
import { useToldTitle } from '../hooks/use-told-title'
import '../module.css'
import { ModuleView } from './module-view'

type SectionProps = { view: Added<View>; address?: string; isFolded: boolean }
type SideProps = { title: string; isFolded: boolean; children: ReactNode }

export const SideSection = ({ title, isFolded, children: body }: SideProps) => {
  if (!isFolded) {
    return (
      <section aria-label={title}>
        <header className="panel-head"><h2 className="cut">{title}</h2></header>
        {body}
      </section>
    )
  }
  return (
    <Accordion collapsible>
      <AccordionItem value="side">
        <AccordionHeader size="small">{title}</AccordionHeader>
        <AccordionPanel collapseMotion={null}>{body}</AccordionPanel>
      </AccordionItem>
    </Accordion>
  )
}

const ViewSide = ({ view, address, isFolded }: SectionProps) => {
  const title = useToldTitle(titleKey(view.key, address), view.title)
  return (
    <SideSection title={title} isFolded={isFolded}><ModuleView view={view} address={address} /></SideSection>
  )
}

export const toggleOf = (isShown: boolean, press: () => void): HeaderAction => ({
  id: 'side',
  label: isShown ? 'Hide the side panel' : 'Show the side panel',
  icon: isShown ? <PanelLeftContractRegular /> : <PanelLeftExpandRegular />,
  press,
})

type PageProps = { view: Added<View>; address?: string; item?: string }

export const ModulePage = ({ view, address, item }: PageProps) => {
  const added = useAdded()
  const [layout] = useShared<Layout>(PAGE_LAYOUT, 'page')
  const isStacked = useMedia('(max-width: 1100px)')
  const isNarrow = useMedia('(max-width: 759px)')
  const [isShown, setIsShown] = useKept('side-shown', true)
  const pane = useLeftPane().sized()
  const container = pageContainer(view.key, added)
  const sections = container ? sectionsIn(container, added.views).filter(one => one.pages?.includes(view.key)) : []
  const isBeside = sections.length > 0 && layout !== 'zen' && (isStacked || layout === 'full')
  const isOpen = isBeside && (isNarrow || isShown)

  return (
    <div className="module-page" data-narrow={isNarrow || undefined}>
      {isOpen && (
        <div className="module-side" style={{ width: isNarrow ? undefined : pane.width }}>
          {sections.map(one => <ViewSide key={one.key} view={one} address={address} isFolded={isNarrow} />)}
        </div>
      )}
      {isOpen && !isNarrow && <PaneDivider pane={pane} edge="right" label="Width of the side panel" />}
      <ModuleView key={view.key} view={view} address={address} item={item} isPage
        extra={isBeside && !isNarrow ? toggleOf(isShown, () => setIsShown(!isShown)) : undefined} />
    </div>
  )
}
