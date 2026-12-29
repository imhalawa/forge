import { lazy, Suspense } from 'react'
import { createPortal } from 'react-dom'

import { Empty } from '../atoms/empty'
import { PaneDivider } from '../atoms/pane-divider'
import { titleKey } from '../domain/module-views'
import { reviewerIn } from '../domain/plugin-needs'
import type { PluginOverview } from '../domain/plugin'
import { useKept } from '../hooks/use-kept'
import { useMedia } from '../hooks/use-media'
import { useLeftPane } from '../hooks/use-pane'
import { useShell } from '../hooks/use-shell'
import { useToldTitle } from '../hooks/use-told-title'
import { SideSection, toggleOf } from '../organisms/module-page'
import { PageHeader } from '../organisms/page-header'
import FilesView from './files-view'

type Props = { address: string; dock?: HTMLElement | null }

const Outdated = () => <Empty title="Forge was rebuilt">Reload this page to open the review.</Empty>

const ReviewPage = lazy(() => import('./review-page').catch(() => ({ default: Outdated })))

const Hosted = ({ address, dock }: Props) => {
  const page = useShell('review', 'review:review', titleKey('review:review', address))
  const side = useShell('review', 'review:files', titleKey('review:files', address))
  const title = useToldTitle(titleKey('review:files', address), 'Changed files')
  const layout = page.useLayout()
  const isNarrow = useMedia('(max-width: 759px)')
  const [isShown, setIsShown] = useKept('side-shown', true)
  const pane = useLeftPane().sized()
  const files = <FilesView shell={side} address={address} />
  const isBeside = dock === undefined && layout !== 'zen'
  const isOpen = isBeside && (isNarrow || isShown)

  return (
    <div className="module-page" data-narrow={isNarrow || undefined}>
      {dock && createPortal(
        <>
          <header className="panel-head"><h2>{title}</h2></header>
          <div className="module-side">{files}</div>
        </>,
        dock,
      )}
      {isOpen && (
        <div className="module-side" style={{ width: isNarrow ? undefined : pane.width }}>
          <SideSection title={title} isFolded={isNarrow}>{files}</SideSection>
        </div>
      )}
      {isOpen && !isNarrow && <PaneDivider pane={pane} edge="right" label="Width of the file list" />}
      <div className="module-view" data-page>
        <PageHeader view="review:review"
          extra={isBeside && !isNarrow ? toggleOf(isShown, () => setIsShown(!isShown)) : undefined} />
        <Suspense fallback={<Empty title="Reading the change" />}>
          <ReviewPage shell={page} address={address} />
        </Suspense>
      </div>
    </div>
  )
}

export const ReviewRoute = ({ plugins, ...page }: Props & { plugins?: PluginOverview[] }) => {
  if (!plugins) return null
  if (!reviewerIn(plugins)) return <Empty title="No review here">No running plugin offers a review.</Empty>
  return <Hosted key={page.address} {...page} />
}
