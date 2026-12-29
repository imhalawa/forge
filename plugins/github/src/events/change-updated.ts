import { fields, text } from '@imhalawa/forge-sdk/shapes'

import { state } from '../domain/shapes'

export const about = 'A pull request changed.'
export const output = fields({ state }, { text })
