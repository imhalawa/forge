import type { CoreEvent } from '@imhalawa/forge-sdk'

import type { MergedChange } from '../domain/merged-change'
import { linkDeploys } from '../store/deploy-links'
import type { Context } from '../store/deploys'

export const linkMergedChange = async ({ address, data }: CoreEvent, context: Context): Promise<void> => {
  if (data.state !== 'merged' || !address) return
  const change = await context.core.request<MergedChange>('read-change', { address })
  await linkDeploys(context, address, change)
}
