import type { Core } from '@imhalawa/forge-sdk'

import { changeAddress } from '../domain/addresses'
import type { ChangeFacts } from '../domain/change'
import { partsOf } from '../domain/part'
import type { RunRecord } from '../domain/run'
import type { Settings } from '../settings'

const BATCH_SIZE = 200

export const readFacts = async (
  core: Core,
  record: RunRecord,
  settings: Settings,
): Promise<Map<string, ChangeFacts>> => {
  const open = partsOf(record).flatMap(part => {
    const address = part.lane?.state === 'merged' ? undefined : changeAddress(settings, part.lane?.prUrl)
    const url = part.lane?.prUrl
    return url && address ? [{ url, address }] : []
  })
  const addresses = open.slice(0, BATCH_SIZE).map(part => part.address)
  if (addresses.length === 0) return new Map()

  const answers = await core.requestMany<ChangeFacts>('read-change', addresses).catch(() => [])
  const byAddress = new Map(answers.map(answered => [answered.address, answered.value]))

  return new Map(
    open.flatMap(({ url, address }) => {
      const value = byAddress.get(address)
      return value ? [[url, value] as const] : []
    }),
  )
}
