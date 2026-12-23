import { Empty } from '../atoms/empty'
import type { ViewTab } from '../library/manifest-facts'
import { WorkPage } from './work-page'

type Props = {
  views?: ViewTab[]
  address?: string
}

const VIEW_CONTRACT = 'view.read@1'

export const ViewPage = ({ views, address }: Props) => {
  if (!views) return <Empty title="Reading the pages" />

  const view = views.find(tab => tab.address === address)
  if (view) return <WorkPage key={view.address} title={view.title} contract={VIEW_CONTRACT} address={view.address} />
  return <Empty title="No plugin shows this page">Switch on the plugin it belongs to.</Empty>
}
