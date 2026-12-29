import { fields, text } from '@imhalawa/forge-sdk/shapes'

export const about = 'The delivery of a ticket changed.'
export const output = fields({}, { about: text })
