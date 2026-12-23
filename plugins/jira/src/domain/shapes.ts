import { fields, oneOf, text } from '@imhalawa/forge-sdk/shapes'

export const stage = oneOf('todo', 'doing', 'done')

export const written = fields({ address: text }, { url: text })
