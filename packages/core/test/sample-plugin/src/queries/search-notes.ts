import { fields, list, text } from '@imhalawa/forge-sdk/shapes'

export const about = 'Notes that hold a text.'
export const input = fields({ text })
export const output = fields({ roots: list(fields({ address: text, node: fields({ label: text }) })) })

export default (asked: { input: { text: string } }) => {
  const isFound = 'widget'.includes(asked.input.text.toLowerCase())
  return { roots: isFound ? [{ address: 'notes:1', node: { label: 'Widget' } }] : [] }
}
