import { anything, fields, flag, text } from '@imhalawa/forge-sdk/shapes'

export const about = 'Something the user should see.'
export const output = fields({ text }, { urgent: flag, detail: anything })
