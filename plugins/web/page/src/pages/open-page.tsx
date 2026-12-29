import { useEffect } from 'react'

import { Empty } from '../atoms/empty'
import { request } from '../core-client/core-client'
import { isReviewable, REVIEW_QUERY, reviewerIn } from '../domain/plugin-needs'
import type { PluginOverview } from '../domain/plugin'

const pageFor = async (address: string, plugins: PluginOverview[]): Promise<string> => {
  if (!isReviewable(address, reviewerIn(plugins))) return 'work'

  await request(REVIEW_QUERY, address)
  return 'review'
}

export const OpenPage = ({ address, plugins }: { address: string; plugins?: PluginOverview[] }) => {
  useEffect(() => {
    if (!plugins) return
    const open = (page: string) => location.replace(`#/${page}/${encodeURIComponent(address)}`)
    pageFor(address, plugins).then(open, () => open('work'))
  }, [address, plugins !== undefined])

  return <Empty title="Opening" />
}
