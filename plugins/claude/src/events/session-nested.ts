import { fields, text } from '@imhalawa/forge-sdk/shapes'

export const about = 'A session was moved under another session, or made top-level again.'
export const output = fields({}, { partOf: text })
