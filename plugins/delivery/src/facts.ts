import type { Core } from '../../../packages/sdk/src'
import { changeAddress } from './addresses'
import { partsOf } from './parts'
import type { ChangeFacts, RunRecord, Settings } from './types'

const BATCH_SIZE = 200

export const readFacts = async (
  core: Core,
  record: RunRecord,
  settings: Settings,
): Promise<Map<string, ChangeFacts>> => {
  const open = partsOf(record).flatMap(part => {
    const address = part.lane?.state === 'merged' ? undefined : changeAddress(settings, part.lane?.prUrl)
    return address ? [{ pullRequest: part.pr, address }] : []
  })
  const addresses = open.slice(0, BATCH_SIZE).map(part => part.address)
  if (addresses.length === 0) return new Map()

  const answers = await core.requestMany<ChangeFacts>('change.facts@1', addresses).catch(() => [])
  const byAddress = new Map(answers.map(answered => [answered.address, answered.value]))

  return new Map(
    open.flatMap(({ pullRequest, address }) => {
      const value = byAddress.get(address)
      return value ? [[pullRequest, value] as const] : []
    }),
  )
}
