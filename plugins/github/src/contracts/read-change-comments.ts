import type { Asked } from '@imhalawa/forge-sdk'

import { ghOf } from '../adapters/gh-program'
import { readComments } from '../adapters/review-comments'
import { placeOf } from '../domain/pull-request-address'
import type { Settings } from '../settings'

export const readChangeComments = ({ address, input, settings }: Asked<Settings, { after?: string }>) => {
  const place = placeOf(address, settings.host)
  return readComments(ghOf(settings), place, input.after)
}
