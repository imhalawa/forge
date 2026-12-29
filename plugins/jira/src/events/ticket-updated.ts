import { fields, text } from '@imhalawa/forge-sdk/shapes'

import { stage } from '../domain/shapes'

export const about = 'A ticket changed.'
export const output = fields({}, { status: text, stage, text })
