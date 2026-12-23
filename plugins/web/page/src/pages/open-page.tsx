import { useEffect } from 'react'

import { Empty } from '../atoms/empty'
import { call, request } from '../library/api'
import { isReviewable, REVIEW_CONTRACT, reviewerIn } from '../library/plugin-needs'
import type { PluginOverview } from '../library/types'

const pageFor = async (address: string): Promise<string> => {
  const plugins = await call<PluginOverview[]>('plugins.list')
  if (!isReviewable(address, reviewerIn(plugins))) return 'work'

  await request(REVIEW_CONTRACT, address)
  return 'review'
}

export const OpenPage = ({ address }: { address: string }) => {
  useEffect(() => {
    const open = (page: string) => location.replace(`#/${page}/${encodeURIComponent(address)}`)
    pageFor(address).then(open, () => open('work'))
  }, [address])

  return <Empty title="Opening" />
}
