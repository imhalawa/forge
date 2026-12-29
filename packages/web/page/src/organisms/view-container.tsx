import type { Container } from '@imhalawa/forge-sdk/contributes'

import type { Added, Contributions } from '../domain/contributions'
import { sectionsIn } from '../domain/left-pane'
import { type SectionProps, ViewSection } from './view-section'

export type ContainerProps = Omit<SectionProps, 'view'> & {
  container: Added<Container>
  views: Contributions['views']
}

export const ViewContainer = ({ container, views, ...section }: ContainerProps) => (
  <section className="tree-panel view-container" aria-label={container.title}>
    <header className="panel-head"><h2 className="cut">{container.title}</h2></header>
    {sectionsIn(container.key, views).map(view => <ViewSection key={view.key} view={view} {...section} />)}
  </section>
)
