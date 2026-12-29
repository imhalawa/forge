import { fields, text } from '@imhalawa/forge-sdk/shapes'

const session = fields({ session: text })

export const about = 'A message is queued for a session.'
export const output = session
