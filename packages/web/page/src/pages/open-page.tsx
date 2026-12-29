import type { View } from '@imhalawa/forge-sdk/contributes'
import { useEffect } from 'react'

import { Empty } from '../atoms/empty'
import { request } from '../core-client/core-client'
import { type Added, contributionsOf } from '../domain/contributions'
import { hashOf, openers } from '../domain/module-views'
import { isReviewable, REVIEW_QUERY, reviewerIn } from '../domain/plugin-needs'
import type { PluginOverview } from '../domain/plugin'

const accepted = async ({ accepts }: Added<View>, address: string): Promise<boolean> =>
  !accepts || request(accepts, address).then(answer => answer !== undefined && answer !== null, () => false)

const moduleHash = async (address: string, views: Added<View>[]): Promise<string | undefined> => {
  for (const view of openers(views, address)) {
    if (await accepted(view, address)) return hashOf(view, address)
  }
}

const pageFor = async (address: string, plugins: PluginOverview[]): Promise<string> => {
  if (!isReviewable(address, reviewerIn(plugins))) return 'work'

  await request(REVIEW_QUERY, address)
  return 'review'
}

export const OpenPage = ({ address, plugins }: { address: string; plugins?: PluginOverview[] }) => {
  useEffect(() => {
    if (!plugins) return
    const hashFor = (page: string) => `#/${page}/${encodeURIComponent(address)}`
    const builtIn = () => pageFor(address, plugins).then(hashFor, () => hashFor('work'))
    moduleHash(address, contributionsOf(plugins).views)
      .then(async hash => location.replace(hash ?? await builtIn()))
  }, [address, plugins !== undefined])

  return <Empty title="Opening" />
}
