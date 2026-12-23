import { useEffect } from 'react'

import { Empty } from '../atoms/empty'
import { call, request } from '../core-client/core-client'
import { isReviewable, REVIEW_QUERY, reviewerIn } from '../domain/plugin-needs'
import type { PluginOverview } from '../domain/plugin'

const pageFor = async (address: string): Promise<string> => {
  const plugins = await call<PluginOverview[]>('plugins.list')
  if (!isReviewable(address, reviewerIn(plugins))) return 'work'

  await request(REVIEW_QUERY, address)
  return 'review'
}

export const OpenPage = ({ address }: { address: string }) => {
  useEffect(() => {
    const open = (page: string) => location.replace(`#/${page}/${encodeURIComponent(address)}`)
    pageFor(address).then(open, () => open('work'))
  }, [address])

  return <Empty title="Opening" />
}
