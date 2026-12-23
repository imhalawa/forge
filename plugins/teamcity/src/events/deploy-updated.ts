import { fields, text } from '@imhalawa/forge-sdk/shapes'

import { state } from '../domain/shapes'

export const about = 'An environment moved on or failed.'
export const output = fields({ environment: text, state }, { url: text })
