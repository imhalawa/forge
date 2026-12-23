import { anything, event, fields, flag, list, oneOf, read, text } from './shapes'
import type { Schema } from '../../core/src/schema-checks'

const count = fields({ text }, { icon: text, label: text })

const person = fields({ name: text }, { url: text, state: text })

const nodeAction = fields(
  { label: text, contract: text },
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

export const treeContracts = [
  read('tree.node@1', 'How one thing looks as a row in a tree.', { output: node }),
  read('tree.rows@1', 'Extra rows a plugin adds under a thing that another plugin owns.', {
    output: fields({ rows: list(row) }),
  }),
  read('view.read@1', 'The rows of a page that a plugin adds, asked at "<plugin>:<view id>".', {
    output: drawnTree,
    timeoutSeconds: 20,
  }),
  event('view.changed@1', 'A page that a plugin adds has different rows.', fields({})),
  read('tree.view@1', 'The nested rows under one address, or under every root when no address is given.', {
    output: drawnTree,
    timeoutSeconds: 20,
  }),
]
