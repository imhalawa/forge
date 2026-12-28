import { fields, text } from '@imhalawa/forge-sdk/shapes'

export const about = 'A session became part of another one, or stands on its own again.'
export const output = fields({}, { partOf: text })
