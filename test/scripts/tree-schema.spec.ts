import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { treeSchemaText } from '../../tools/write-schemas'

test('schemas/tree.schema.json is the tree schema the code enforces, written by tools/write-schemas.ts', () => {
  expect(readFileSync(join(import.meta.dir, '..', '..', 'schemas', 'tree.schema.json'), 'utf8')).toBe(treeSchemaText())
})
