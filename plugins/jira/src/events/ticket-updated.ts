import { fields, text } from '@imhalawa/forge-sdk/shapes'

import { stage } from '../domain/shapes'

export const about = 'A ticket was read again and is different.'
export const output = fields({}, { status: text, stage, text })
