import { expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { describePlugin } from '../src/describe-plugin'
import { entryCode } from '../src/entry-code'

const FUNCTION = 'export default () => ({})'
const ANSWER = `export const about = 'One widget.'\n${FUNCTION}`
const ASKING = "export default ({ core }) => core.request('read-change', {})"
const SENDING = "core.commit({ events: [{ name: 'widget-updated', address: 'acme:1' }] })"

const makePlugin = (files: Record<string, string>, manifest: object = {}): string => {
  const folder = mkdtempSync(join(tmpdir(), 'forge-builder-'))
  const all = { 'manifest.json': JSON.stringify({ id: 'acme', ...manifest }), ...files }
  for (const [name, text] of Object.entries(all)) {
    const path = join(folder, name)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, text)
  }
  return folder
}

test('works out from the files what a plugin offers, asks, sends and hears', async () => {
  const { manifest, definitions } = await describePlugin(makePlugin({
    'src/queries/read-ticket.ts': `export const forAgents = true\n${ANSWER}`,
    'src/queries/read-widget.ts': `export const answersFor = ['all']\n${ANSWER}`,
    'src/commands/move-ticket.ts': `export const about = 'Moves it.'\n${ASKING}`,
    'src/events/widget-updated.ts': "export const about = 'A widget changed.'",
    'src/listeners/change-updated.ts': "export default (_, { core }) => core.publish({ name: 'widget-updated' })",
  }))

  expect(manifest).toMatchObject({
    offers: ['move-ticket', 'read-ticket', 'read-widget'],
    asks: ['read-change'],
    sends: ['widget-updated'],
    listensTo: ['change-updated'],
    agentTools: ['read-ticket'],
    answersForOthers: { 'read-widget': ['all'] },
  })
  expect(definitions.find(({ name }) => name === 'read-widget')).toMatchObject({ kind: 'query', about: 'One widget.' })
  expect(definitions).toHaveLength(4)
})

test.each([
  ['a query that does not say what it is', { 'src/queries/read-widget.ts': FUNCTION }, 'needs an "about" export'],
  ['an event that is sent and not described', { 'src/domain/tell.ts': SENDING }, 'Add src/events/widget-updated.ts'],
  ['a file without a default export', { 'src/queries/read-ticket.ts': "export const about = 'It.'" }, 'default export'],
  ['a job without a moment', { 'src/jobs/refresh.ts': FUNCTION }, 'everySeconds'],
  ['a main file', { 'src/main.ts': '' }, 'Forge generates the entry file'],
])('refuses %s', async (_, files, reason) => {
  await expect(describePlugin(makePlugin(files as Record<string, string>))).rejects.toThrow(reason)
})

test('a manifest repeats nothing, but may name what the build cannot find', async () => {
  const { manifest } = await describePlugin(makePlugin({}, { asks: ['read-tree'], listensTo: ['widget-updated'] }))

  expect(manifest).toMatchObject({ asks: ['read-tree'], listensTo: ['widget-updated'] })
  await expect(describePlugin(makePlugin({}, { offers: [] }))).rejects.toThrow('remove "offers"')
})

test('wires every file by its folder', async () => {
  const { files } = await describePlugin(makePlugin({
    'src/queries/read-ticket.ts': ANSWER,
    'src/listeners/any-change.ts': `export const events = ['change-updated', 'link-added']\n${ANSWER}`,
    'src/jobs/refresh.ts': `export const everySeconds = 30\n${ANSWER}`,
    'src/jobs/open.ts': `export const when = 'start'\n${ANSWER}`,
  }))

  const wiring = entryCode(files).split('\n').filter(line => line.startsWith('plugin.'))
  expect(wiring.map(line => line.replace(/file\d/, 'file')).sort()).toEqual([
    'plugin.atStart(file)',
    'plugin.every(30, file)',
    "plugin.offer('read-ticket', file)",
    "plugin.on('change-updated', file)",
    "plugin.on('link-added', file)",
  ])
})
