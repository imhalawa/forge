import { fields, text } from '@imhalawa/forge-sdk/shapes'

import { state } from '../domain/shapes'

export const about = 'A pull request is different from the last time it was read.'
export const output = fields({ state }, { text })
