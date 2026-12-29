import { fields, list, oneOf, text } from '@imhalawa/forge-sdk/shapes'

export const about = 'A note was added.'
export const output = fields({}, { text, show: list(oneOf('activity', 'toast', 'news')) })
