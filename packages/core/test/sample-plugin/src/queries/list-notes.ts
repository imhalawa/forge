import { fields, list, text } from '@imhalawa/forge-sdk/shapes'

export const about = 'Every note.'
export const output = fields({ roots: list(fields({ address: text, node: fields({ label: text }) })) })

export default () => ({ roots: [{ address: 'notes:1', node: { label: 'Widget' } }] })
