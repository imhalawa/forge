import type { Schema } from '@imhalawa/forge-sdk/json-schema'
import { anything, fields, flag, list, oneOf, text } from '@imhalawa/forge-sdk/shapes'

const count = fields({ text }, { icon: text, label: text })
const person = fields({ name: text }, { url: text, state: text })
const action = fields(
  { label: text },
  { command: text, open: text, icon: text, address: text, input: anything, confirm: text },
)

const look = {
  icon: text,
  state: text,
  tone: oneOf('neutral', 'active', 'good', 'bad', 'attention'),
  url: text,
  note: text,
  counts: list(count),
  actions: list(action),
  people: list(person),
}

const rowWithin = (levels: number): Schema => {
  if (levels === 0) return fields({ label: text }, look)
  return fields({ label: text }, { ...look, rows: list(rowWithin(levels - 1)) })
}

export const extraRows: Schema = fields({ rows: list(rowWithin(2)) }, { label: text })

export const treeNode: Schema = rowWithin(3)

const drawnNode: Schema = {
  type: 'object',
  required: ['address', 'node'],
  properties: {
    address: text,
    node: treeNode,
    isOld: flag,
    isReference: flag,
    children: list({ $ref: '#/$defs/drawnNode' }),
  },
}

export const drawnTree: Schema = {
  ...fields({ roots: list({ $ref: '#/$defs/drawnNode' }) }),
  $defs: { drawnNode },
}
