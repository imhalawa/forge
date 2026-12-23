import { fields, text } from '@imhalawa/forge-sdk/shapes'

import { state } from '../domain/shapes'

export const about = 'A session changed state.'
export const output = fields({ state }, { title: text })
