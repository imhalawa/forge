import { Empty } from '../atoms/empty'
import { PressButton } from '../atoms/press-button'
import type { Contributions } from '../domain/contributions'
import type { Place, Route } from '../domain/place'
import type { PluginOverview } from '../domain/plugin'
import type { Asked } from '../hooks/use-asked'
import type { Press } from '../hooks/use-actions'
import type { ReviewLayout } from '../hooks/use-review-layout'
import { ModulePage } from '../organisms/module-page'
import { OpenPage } from './open-page'
import { OutlinePage } from './outline-page'
import { PluginsPage } from './plugins-page'
import { ReviewRoute } from './review-route'
import { TaskPage } from './task-page'
import { RowsPage } from './rows-page'

type Props = {
  route: Route
  place: Place
  views: Contributions['views']
  asked: Asked<PluginOverview[]>
  isWorkRead: boolean
  isBusy: boolean
  press: Press
  onStart: () => void
  layout: ReviewLayout
  onLayout: (next: ReviewLayout) => void
  dock?: HTMLElement | null
}

const NoTask = ({ onStart }: { onStart: () => void }) => (
  <Empty title="No task yet"><PressButton onPress={onStart}>Start new work</PressButton></Empty>
)

export const PlaceContent = (props: Props) => {
  const { route, place, views, asked, isWorkRead, onStart, layout, onLayout, dock, ...doing } = props
  const { page, name } = route
  const { task, part } = place
  const plugins = asked.value

  if (place.view) return <ModulePage key={place.view.key} view={place.view} address={place.address} />
  if (page === 'review' && name) {
    return (
      <ReviewRoute plugins={plugins} address={name} layout={layout} onLayout={onLayout} dock={dock} key={name} />
    )
  }
  if (page === 'open' && name) return <OpenPage address={name} plugins={plugins} />
  if (page === 'plugins') return <PluginsPage asked={asked} selected={name} dock={dock} />
  if (page === 'view') return <RowsPage views={views} address={name} item={route.item} plugins={plugins} />

  if (task && part) return <TaskPage task={task} part={part} plugins={plugins ?? []} {...doing} />
  if (name) return <OutlinePage key={name} address={name} plugins={plugins} />
  return isWorkRead ? <NoTask onStart={onStart} /> : <Empty title="Reading your work" />
}
