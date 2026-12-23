import { anything, event, fields, flag, list, oneOf, query, text } from './shapes'
import type { Schema } from '@imhalawa/forge-sdk/json-schema'

const count = fields({ text }, { icon: text, label: text })

const person = fields({ name: text }, { url: text, state: text })

const nodeAction = fields(
  { label: text, request: text },
  { icon: text, address: text, input: anything, confirm: text },
)

const nodeFields = {
  label: text,
  icon: text,
  state: text,
  tone: oneOf('neutral', 'active', 'good', 'bad', 'attention'),
  url: text,
  note: text,
  counts: list(count),
  actions: list(nodeAction),
  people: list(person),
}

const { label, ...optionalFields } = nodeFields

const rowOfLevel = (level: number): Schema => {
  if (level === 0) return fields({ label }, optionalFields)
  const rows = list(rowOfLevel(level - 1))
  return fields({ label }, { ...optionalFields, rows })
}

const row = rowOfLevel(2)
const node = rowOfLevel(3)

const drawnNode: Schema = {
  type: 'object',
  required: ['address', 'node'],
  properties: {
    address: text,
    node,
    isOld: flag,
    isReference: flag,
    children: list({ $ref: '#/$defs/drawnNode' }),
  },
}

const drawnTree: Schema = {
  ...fields({ roots: list({ $ref: '#/$defs/drawnNode' }) }),
  $defs: { drawnNode },
}

export const treeDefinitions = [
  query('read-tree-node', 'How one thing looks as a row in a tree.', { output: node }),
  query('read-tree-rows', 'Extra rows a plugin adds under a thing that another plugin owns.', {
    output: fields({ rows: list(row) }),
  }),
  query('read-view', 'The rows of a page that a plugin adds, asked at "<plugin>:<view id>".', {
    output: drawnTree,
    timeoutSeconds: 20,
  }),
  event('view-updated', 'A page that a plugin adds has different rows.', fields({})),
  query('read-tree', 'The nested rows under one address, or under every root when no address is given.', {
    output: drawnTree,
    timeoutSeconds: 20,
  }),
]
