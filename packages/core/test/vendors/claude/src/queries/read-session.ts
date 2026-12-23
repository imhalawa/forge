import { fields, text } from '@imhalawa/forge-sdk/shapes'

export const about = 'A made-up session, always working.'
export const output = fields({ state: text })

export default () => ({ state: 'working' })
