import { join, resolve } from 'node:path'

import { TREE_SCHEMA } from '../src/views/tree-schema'

const FORGE = resolve(import.meta.dir, '..')

export const treeSchemaText = () => `${JSON.stringify(TREE_SCHEMA, null, 2)}\n`

if (import.meta.main) await Bun.write(join(FORGE, 'schemas', 'tree.schema.json'), treeSchemaText())
