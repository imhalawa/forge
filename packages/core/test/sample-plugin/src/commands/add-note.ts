import { fields, text } from '@imhalawa/forge-sdk/shapes'

export const about = 'Adds one note.'
export const output = fields({ label: text })
export const answersFor = ['all']

export default () => ({ label: 'Widget' })
