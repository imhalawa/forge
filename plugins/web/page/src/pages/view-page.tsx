import { Empty } from '../atoms/empty'
import type { ViewTab } from '../domain/manifest-facts'
import { OutlinePage } from './outline-page'

type Props = {
  views?: ViewTab[]
  address?: string
}

const VIEW_QUERY = 'read-view'

export const ViewPage = ({ views, address }: Props) => {
  if (!views) return <Empty title="Reading the pages" />

  const view = views.find(tab => tab.address === address)
  if (view) return <OutlinePage key={view.address} title={view.title} query={VIEW_QUERY} address={view.address} />
  return <Empty title="No plugin shows this page">Switch on the plugin it belongs to.</Empty>
}
