import { fields, list, oneOf, text } from '@imhalawa/forge-sdk/shapes'

import { state } from '../domain/shapes'

export const about = 'An environment moved on or failed.'
export const output = fields({ environment: text, state }, {
  url: text,
  text,
  show: list(oneOf('activity', 'toast', 'news')),
})
