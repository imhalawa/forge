import { type Core, Problem } from '@imhalawa/forge-sdk'

import { changeAddress } from '../domain/addresses'
import type { Settings } from '../settings'

export const mergeChange = async (core: Core, settings: Settings, url: string | null | undefined): Promise<void> => {
  const address = changeAddress(settings, url)
  if (!address) throw new Problem('refused', 'This part has no pull request to merge.')

  const { headCommit } = await core.request<{ headCommit: string }>('read-change', { address })
  await core.request('merge-change', { address, input: { headCommit }, commandId: crypto.randomUUID() })
}
