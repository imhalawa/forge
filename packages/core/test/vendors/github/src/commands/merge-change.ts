import type { Asked } from '@imhalawa/forge-sdk'
import { anything } from '@imhalawa/forge-sdk/shapes'

export const about = 'Merges the made-up pull request.'
export const input = anything
export const output = anything

export default async ({ core, address }: Asked<object>) => {
  await core.commit({
    writes: [{ collection: 'merged', key: address, value: true }],
    events: [{ name: 'change-updated', address, data: { state: 'merged' } }],
  })
  return {}
}
