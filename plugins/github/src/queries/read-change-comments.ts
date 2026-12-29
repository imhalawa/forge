import type { Asked } from '@imhalawa/forge-sdk'
import { fields, flag, list, number, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { ghOf } from '../adapters/gh-program'
import { readComments } from '../adapters/review-comments'
import { placeOf } from '../domain/pull-request-address'
import type { Settings } from '../settings'

const comment = fields(
  { id: text, by: text, text, at: text },
  { file: text, line: number, url: text, isResolved: flag },
)

export const about = 'The comments and reviews of a pull request, oldest first.'
export const input = fields({}, { after: { ...text, description: 'Only comments written after this time (ISO '
  + '8601).' } })
export const output = fields({ comments: list(comment) })
export const timeoutSeconds = 30
export const forAgents = true

type Input = ValueOf<typeof input>

export default ({ address, input, settings }: Asked<Settings, Input>) => {
  const place = placeOf(address, settings.host)
  return readComments(ghOf(settings), place, input.after)
}
