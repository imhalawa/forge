import { anything, fields, flag, list, oneOf, text } from '@imhalawa/forge-sdk/shapes'

export const about = 'A notification for the user.'
export const output = fields({ text }, {
  urgent: flag,
  detail: anything,
  show: list(oneOf('activity', 'toast', 'news')),
})
