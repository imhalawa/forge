import { Empty } from '../atoms/empty'
import type { Contributions } from '../domain/contributions'
import { NOWHERE, type Place, type Route } from '../domain/place'
import type { PluginOverview } from '../domain/plugin'
import type { Asked } from '../hooks/use-asked'
import { ModulePage } from '../organisms/module-page'
import { NoPage } from '../molecules/no-page'
import { OpenPage } from './open-page'
import { PluginsPage } from './plugins-page'
import { RowsPage } from './rows-page'

type Props = {
  route: Route
  place: Place
  views: Contributions['views']
  asked: Asked<PluginOverview[]>
  dock?: HTMLElement | null
}

export const PlaceContent = ({ route, place, views, asked, dock }: Props) => {
  const { page, name } = route
  const plugins = asked.value

  if (place.view) {
    const { view, address, item } = place
    return <ModulePage key={view.key} view={view} address={address} item={item} />
  }
  if (place.current === NOWHERE && plugins) return <NoPage />
  if (page === 'open' && name) return <OpenPage address={name} plugins={plugins} />
  if (page === 'plugins') return <PluginsPage asked={asked} selected={name} dock={dock} />
  if (page === 'view') return <RowsPage views={views} address={name} item={route.item} plugins={plugins} />
  return <Empty title="Loading" />
}
