import type { View } from '@imhalawa/forge-sdk/contributes'

import { Empty } from '../atoms/empty'
import type { Added } from '../domain/contributions'
import type { PluginOverview } from '../domain/plugin'
import { useRows } from '../hooks/use-rows'
import { ModuleView } from '../organisms/module-view'
import { OutlineList } from './outline-page'

type Props = { view: Added<View>; item?: string; plugins: PluginOverview[] }

const Rows = ({ view, item, plugins }: Props) => (
  <OutlineList title={view.title} plugins={plugins} {...useRows(view, item)} />
)

type PageProps = { views: Added<View>[]; address?: string; item?: string; plugins?: PluginOverview[] }

export const RowsPage = ({ views, address, item, plugins }: PageProps) => {
  if (!plugins) return <Empty title="Reading the pages" />

  const view = views.find(one => one.where === 'page' && one.key === address)
  if (view?.module) return <ModuleView key={view.key} view={view} address={item} isPage />
  if (view) return <Rows key={view.key} view={view} item={item} plugins={plugins} />
  return <Empty title="No plugin shows this page">Switch on the plugin it belongs to.</Empty>
}
