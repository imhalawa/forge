import { fields, text } from '@imhalawa/forge-sdk/shapes'

import { totals } from '../domain/shapes'

export const about = 'A test run finished.'
export const output = fields(totals, { text })
