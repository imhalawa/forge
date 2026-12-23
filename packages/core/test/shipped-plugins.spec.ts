import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { contracts } from '../../contracts/src'
import type { Manifest } from '../src/plugins/manifest'
import { problemsOfPlugin } from '../src/plugins/manifest-checks'
import { MANIFEST_SCHEMA } from '../src/plugins/manifest-schema'
import { check } from '../src/schema-checks'

const PLUGINS = resolve(import.meta.dir, '..', '..', '..', 'plugins')
const paths = [...new Bun.Glob('*/forge.json').scanSync(PLUGINS)].sort()
const reads = new Set(contracts.filter(contract => contract.kind === 'read').map(contract => contract.id))

test.each(paths)('%s is complete, and lets an agent only read', path => {
  const folder = join(PLUGINS, path)
  const { value, problems } = check(JSON.parse(readFileSync(folder, 'utf8')), MANIFEST_SCHEMA)
  expect(problems).toEqual([])

  const manifest = value as Manifest
  expect(problemsOfPlugin({ folder, manifest, contracts })).toEqual([])
  expect((manifest.agentTools ?? []).filter(id => !reads.has(id))).toEqual([])
})
