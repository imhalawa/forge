import type { Asked } from '@imhalawa/forge-sdk'
import { fields, text } from '@imhalawa/forge-sdk/shapes'

export const about = 'Adds one note.'
export const output = fields({ label: text })
export const answersFor = ['all']

export default async ({ core }: Asked) => {
  const data = { text: 'Widget was added', show: ['activity', 'toast'] }
  await core.publish({ name: 'note-added', data })
  return { label: 'Widget' }
}
