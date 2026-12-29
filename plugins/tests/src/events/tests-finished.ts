import { fields, text } from '@imhalawa/forge-sdk/shapes'

import { totals } from '../domain/shapes'

export const about = 'A test run ended.'
export const output = fields(totals, { text })
