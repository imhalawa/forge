import type { View } from '@imhalawa/forge-sdk/contributes'

import { Empty } from '../atoms/empty'
import type { Added } from '../domain/contributions'
import type { PluginOverview } from '../domain/plugin'
import { useRows } from '../hooks/use-rows'
import { OutlineList } from '../organisms/outline'

type Props = { view: Added<View>; item?: string }

const Rows = ({ view, item }: Props) => <OutlineList title={view.title} {...useRows(view, item)} />

type PageProps = { views: Added<View>[]; address?: string; item?: string; plugins?: PluginOverview[] }

export const RowsPage = ({ views, address, item, plugins }: PageProps) => {
  if (!plugins) return <Empty title="Reading the pages" />

  const view = views.find(one => one.where === 'page' && one.key === address)
  if (view) return <Rows key={view.key} view={view} item={item} />
  return <Empty title="No plugin shows this page">Switch on the plugin it belongs to.</Empty>
}
