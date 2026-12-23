import type { Asked } from '@imhalawa/forge-sdk'
import { fields, text } from '@imhalawa/forge-sdk/shapes'

export const about = 'Remembers a brief, and starts nothing.'
export const input = fields({ folder: text, title: text, brief: text })
export const output = fields({ address: text })

export default async ({ core, input }: Asked<object>) => {
  await core.put('sessions', 'one', input)
  return { address: 'claude:one' }
}
