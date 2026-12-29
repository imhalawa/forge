import { anything, fields, flag, list, oneOf, text } from '@imhalawa/forge-sdk/shapes'

export const about = 'Something the user should see.'
export const output = fields({ text }, {
  urgent: flag,
  detail: anything,
  show: list(oneOf('activity', 'toast', 'news')),
})
