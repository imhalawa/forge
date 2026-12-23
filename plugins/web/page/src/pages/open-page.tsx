import { useEffect } from 'react'

import { Empty } from '../atoms/empty'
import { call, request } from '../library/api'
import { addressFor, isReviewable, REVIEW_CONTRACT, reviewSources } from '../library/plugin-needs'
import type { PluginOverview } from '../library/types'

const pageFor = async (address: string): Promise<string> => {
  const sources = reviewSources(await call<PluginOverview[]>('plugins.list'))
  if (!sources || !isReviewable(address, sources)) return 'work'

  await request(REVIEW_CONTRACT, addressFor(sources.review, address))
  return 'review'
}

export const OpenPage = ({ address }: { address: string }) => {
  useEffect(() => {
    const open = (page: string) => location.replace(`#/${page}/${encodeURIComponent(address)}`)
    pageFor(address).then(open, () => open('work'))
  }, [address])

  return <Empty title="Opening" />
}
