import { fields, list, oneOf, text } from '@imhalawa/forge-sdk/shapes'

import { state } from '../domain/shapes'

export const about = 'The deploy to an environment changed state.'
export const output = fields({ environment: text, state }, {
  url: text,
  text,
  show: list(oneOf('activity', 'toast', 'news')),
})
