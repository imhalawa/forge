import { fields, text } from '@imhalawa/forge-sdk/shapes'

export const about = 'The user approved a change.'
export const output = fields({}, { branch: text, text })
