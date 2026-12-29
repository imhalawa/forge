import { fields, number, text } from '@imhalawa/forge-sdk/shapes'

export const about = 'How many notes wait.'
export const output = fields({ amount: number }, { text })

export default () => ({ amount: 1, text: '1 note' })
