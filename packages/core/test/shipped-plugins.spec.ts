import { expect, test } from 'bun:test'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

import { describePlugin } from '@imhalawa/forge-plugin-builder/describe-plugin'
import type { Schema } from '@imhalawa/forge-sdk/json-schema'
import type { Manifest } from '../src/plugins/manifest'
import { problemsOfPlugin } from '../src/plugins/manifest-checks'
import { MANIFEST_SCHEMA } from '../src/plugins/manifest-schema'
import { check } from '../src/schema-checks'

const PLUGINS = resolve(import.meta.dir, '..', '..', '..', 'plugins')
const paths = [...new Bun.Glob('*/manifest.json').scanSync(PLUGINS)].sort()

const readSettings = (folder: string): Schema | undefined => {
  const path = join(folder, 'settings.schema.json')
  return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : undefined
}

test.each(paths)('%s is complete, and lets an agent only read', async path => {
  const folder = join(PLUGINS, dirname(path))
  const { manifest: described, definitions } = await describePlugin(folder)
  const { value, problems } = check(described, MANIFEST_SCHEMA)
  expect(problems).toEqual([])

  const manifest = value as Manifest
  expect(problemsOfPlugin({ folder, manifest, settings: readSettings(folder), definitions })).toEqual([])

  const queries = definitions.filter(({ kind }) => kind === 'query').map(({ name }) => name)
  expect((manifest.agentTools ?? []).filter(name => !queries.includes(name))).toEqual([])
})
