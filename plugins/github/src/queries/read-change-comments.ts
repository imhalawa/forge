import type { InputOf } from '@imhalawa/forge-catalog'
import type { Asked } from '@imhalawa/forge-sdk'

import { ghOf } from '../adapters/gh-program'
import { readComments } from '../adapters/review-comments'
import { placeOf } from '../domain/pull-request-address'
import type { Settings } from '../settings'

export const forAgents = true

export default ({ address, input, settings }: Asked<Settings, InputOf<'read-change-comments'>>) => {
  const place = placeOf(address, settings.host)
  return readComments(ghOf(settings), place, input.after)
}
