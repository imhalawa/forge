import type { Asked } from '@imhalawa/forge-sdk'
import { anything } from '@imhalawa/forge-sdk/shapes'

export const about = 'One made-up pull request.'
export const output = anything

const READY = { state: 'open', headCommit: 'abc', mergeable: true, missing: [], checks: [{ state: 'passed' }] }

export default async ({ core, address }: Asked<object>) => {
  const merged = await core.get('merged', address)
  return merged ? { ...READY, state: 'merged', mergeable: false } : READY
}
