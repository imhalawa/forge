import { fields, number, text } from '@imhalawa/forge-sdk/shapes'

export const about = 'Review comments were sent.'
export const output = fields({ sent: number }, { text })
