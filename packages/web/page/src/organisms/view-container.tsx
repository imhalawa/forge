import type { Container } from '@imhalawa/forge-sdk/contributes'

import type { Added, Contributions } from '../domain/contributions'
import { sectionsIn } from '../domain/left-pane'
import { PaneClose } from '../molecules/pane-close'
import { type SectionProps, ViewSection } from './view-section'

export type ContainerProps = Omit<SectionProps, 'view'> & {
  container: Added<Container>
  views: Contributions['views']
  onClose?: () => void
}

export const ViewContainer = ({ container, views, onClose, ...section }: ContainerProps) => (
  <section className="tree-panel view-container" aria-label={container.title}>
    <header className="panel-head">
      <h2 className="cut">{container.title}</h2>
      <PaneClose name={container.title} onClose={onClose} />
    </header>
    {sectionsIn(container.key, views).map(view => <ViewSection key={view.key} view={view} {...section} />)}
  </section>
)
