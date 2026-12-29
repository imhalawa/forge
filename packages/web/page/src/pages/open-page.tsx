import type { View } from '@imhalawa/forge-sdk/contributes'
import { useEffect } from 'react'

import { Empty } from '../atoms/empty'
import { request } from '../core-client/core-client'
import { type Added, contributionsOf } from '../domain/contributions'
import { hashOf, openers } from '../domain/module-views'
import type { PluginOverview } from '../domain/plugin'

const accepted = async ({ accepts }: Added<View>, address: string): Promise<boolean> =>
  !accepts || request(accepts, address).then(answer => answer !== undefined && answer !== null, () => false)

const moduleHash = async (address: string, views: Added<View>[]): Promise<string | undefined> => {
  for (const view of openers(views, address)) {
    if (await accepted(view, address)) return hashOf(view, address)
  }
}

export const OpenPage = ({ address, plugins }: { address: string; plugins?: PluginOverview[] }) => {
  useEffect(() => {
    if (!plugins) return
    moduleHash(address, contributionsOf(plugins).views)
      .then(hash => location.replace(hash ?? `#/work/${encodeURIComponent(address)}`))
  }, [address, plugins !== undefined])

  return <Empty title="Opening" />
}
