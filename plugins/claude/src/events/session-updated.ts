import { fields, list, oneOf, text } from '@imhalawa/forge-sdk/shapes'

import { state } from '../domain/shapes'

export const about = 'A session changed state.'
export const output = fields({ state }, { title: text, text, show: list(oneOf('activity', 'toast', 'news')) })
