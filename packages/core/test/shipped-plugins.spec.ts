import { expect, test } from 'bun:test'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

import { contracts } from '@imhalawa/forge-contracts'
import type { Schema } from '@imhalawa/forge-sdk/json-schema'
import type { Manifest } from '../src/plugins/manifest'
import { problemsOfPlugin } from '../src/plugins/manifest-checks'
import { MANIFEST_SCHEMA } from '../src/plugins/manifest-schema'
import { check } from '../src/schema-checks'

const PLUGINS = resolve(import.meta.dir, '..', '..', '..', 'plugins')
const paths = [...new Bun.Glob('*/manifest.json').scanSync(PLUGINS)].sort()
const reads = new Set(contracts.filter(contract => contract.kind === 'read').map(contract => contract.id))

const readIn = (folder: string, name: string): unknown => {
  const path = join(folder, name)
  return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : undefined
}

test.each(paths)('%s is complete, and lets an agent only read', path => {
  const folder = join(PLUGINS, dirname(path))
  const { value, problems } = check(readIn(folder, 'manifest.json'), MANIFEST_SCHEMA)
  expect(problems).toEqual([])

  const manifest = value as Manifest
  const settings = readIn(folder, 'settings.schema.json') as Schema | undefined
  expect(problemsOfPlugin({ folder, manifest, settings, contracts })).toEqual([])
  expect((manifest.agentTools ?? []).filter(id => !reads.has(id))).toEqual([])
})
