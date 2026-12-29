import type { Container } from '@imhalawa/forge-sdk/contributes'

import type { Added, Contributions } from '../domain/contributions'
import { sectionsIn } from '../domain/left-pane'
import { useSectionSizes } from '../hooks/use-section-sizes'
import { useSectionState } from '../hooks/use-section-state'
import { PaneClose } from '../molecules/pane-close'
import { ShownMenu } from '../molecules/shown-menu'
import { type RowsProps, ViewSection } from './view-section'

export type ContainerProps = Omit<RowsProps, 'view'> & {
  container: Added<Container>
  views: Contributions['views']
  onClose?: () => void
  className?: string
}

export const ViewContainer = (props: ContainerProps) => {
  const { container, views, onClose, className = 'tree-panel view-container', ...rows } = props
  const added = sectionsIn(container.key, views)
  const sections = useSectionState(container.key, added.map(view => view.key))
  const { keep, edgeAbove } = useSectionSizes(sections)
  const viewOf = (key: string) => added.find(view => view.key === key)!

  return (
    <section className={className} aria-label={container.title}>
      <header className="panel-head">
        <h2 className="cut">{container.title}</h2>
        <ShownMenu title={container.title} items={added}
          shown={sections.all.filter(key => !sections.isHidden(key))} onToggle={sections.toggleHidden} />
        <PaneClose name={container.title} onClose={onClose} />
      </header>
      {sections.shown.map(key => (
        <ViewSection key={key} view={viewOf(key)} sections={sections} height={sections.sizes[key]}
          keep={keep(key)} edge={edgeAbove(key)} {...rows} />
      ))}
    </section>
  )
}
