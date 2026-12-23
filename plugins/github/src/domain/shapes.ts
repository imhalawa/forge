import { fields, oneOf, text } from '@imhalawa/forge-sdk/shapes'

export const state = oneOf('open', 'merged', 'closed')

export const opened = fields({ address: text, url: text })
