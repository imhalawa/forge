import { expect, test } from 'bun:test'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

import { describePlugin } from '@imhalawa/forge-plugin-builder/describe-plugin'
import type { Schema } from '@imhalawa/forge-sdk/json-schema'
import { FORGE_EVENTS } from '@imhalawa/forge-sdk/version'
import type { Manifest } from '../src/plugins/manifest'
import { problemsOfPlugin } from '../src/plugins/manifest-checks'
import { MANIFEST_SCHEMA } from '../src/plugins/manifest-schema'
import { check } from '../src/schema-checks'

const PLUGINS = resolve(import.meta.dir, '..', '..', '..', 'plugins')
const AGENT_COMMANDS = [
  'change-run',
  'commit-staged-files',
  'create-ticket',
  'open-change',
  'prepare-worktree',
  'push-branch',
  'rebase-branch',
  'remove-worktree',
  'reply-review-comment',
  'send-session-message',
  'start-session',
  'suggest-review-comment',
  'summarize-review',
  'update-change',
]
const paths = [...new Bun.Glob('*/manifest.json').scanSync(PLUGINS)].sort()

const readSettings = (folder: string): Schema | undefined => {
  const path = join(folder, 'settings.schema.json')
  return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : undefined
}

test.each(paths)('%s is complete, and lets an agent change only what it may', async path => {
  const folder = join(PLUGINS, dirname(path))
  const { manifest: described, definitions } = await describePlugin(folder)
  const { value, problems } = check(described, MANIFEST_SCHEMA)
  expect(problems).toEqual([])

  const manifest = value as Manifest
  expect(problemsOfPlugin({ folder, manifest, settings: readSettings(folder), definitions })).toEqual([])

  const commands = definitions.filter(({ kind }) => kind === 'command').map(({ name }) => name)
  const allowed = (manifest.agentTools ?? []).filter(name => commands.includes(name))
  expect(allowed.filter(name => !AGENT_COMMANDS.includes(name))).toEqual([])
})

test('whatever a plugin asks or listens to, another one offers or sends', async () => {
  const described = await Promise.all(paths.map(path => describePlugin(join(PLUGINS, dirname(path)))))
  const manifests = described.map(({ manifest }) => manifest)
  const provided = new Set([...FORGE_EVENTS, ...manifests.flatMap(({ offers, sends = [] }) => [...offers, ...sends])])

  const needed = manifests.flatMap(({ asks = [], listensTo = [] }) => [...asks, ...listensTo])
  const missing = needed.filter(name => !provided.has(name))
  expect(missing).toEqual([])
})

const ANNOUNCED = [
  'change-updated',
  'deploy-updated',
  'notice-raised',
  'question-asked',
  'review-approved',
  'review-sent',
  'session-updated',
  'tests-finished',
  'ticket-updated',
]

test.each(paths)('%s words every event it announces', async path => {
  const { manifest, definitions } = await describePlugin(join(PLUGINS, dirname(path)))
  const { contributes, sends = [] } = manifest as Manifest
  const announced = contributes?.announce ?? []
  const wordsOf = (name: string) =>
    definitions.find(definition => definition.name === name)?.output?.properties?.text

  expect(announced.filter(name => !wordsOf(name))).toEqual([])
  expect(sends.filter(name => ANNOUNCED.includes(name) && !announced.includes(name))).toEqual([])
})
