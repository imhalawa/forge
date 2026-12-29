import type { View } from '@imhalawa/forge-sdk/contributes'
import { useEffect, useState } from 'react'

import { Empty } from '../atoms/empty'
import { request } from '../core-client/core-client'
import { type Added, contributionsOf } from '../domain/contributions'
import { hashOf, leadView, openers } from '../domain/module-views'
import type { PluginOverview } from '../domain/plugin'
import { OutlinePage } from '../organisms/outline'


const accepted = async ({ accepts }: Added<View>, address: string): Promise<boolean> =>
  !accepts || request(accepts, address).then(answer => answer !== undefined && answer !== null, () => false)

const moduleHash = async (address: string, plugins: PluginOverview[]): Promise<string | undefined> => {
  const { views, ribbon } = contributionsOf(plugins)
  for (const view of openers(views, address)) {
    if (await accepted(view, address)) return hashOf(view, address)
  }
  const lead = leadView(ribbon, views)
  return lead?.tabbed ? hashOf(lead, address) : undefined
}

export const OpenPage = ({ address, plugins }: { address: string; plugins?: PluginOverview[] }) => {
  const [isUnopened, setIsUnopened] = useState(false)
  useEffect(() => {
    setIsUnopened(false)
    if (!plugins) return
    moduleHash(address, plugins).then(hash => (hash ? location.replace(hash) : setIsUnopened(true)))
  }, [address, plugins !== undefined])

  return isUnopened ? <OutlinePage key={address} address={address} /> : <Empty title="Opening" />
}
