import { expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { describePlugin } from '../src/describe-plugin'
import { entryCode } from '../src/entry-code'

const ANSWER = 'export default () => ({})'
const OWN_QUERY = `export const about = 'One widget.'\n${ANSWER}`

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
    'src/queries/read-widget.ts': `export const answersFor = ['all']\n${OWN_QUERY}`,
    'src/commands/move-ticket.ts': "export default ({ core }) => core.request('read-change', {})",
    'src/events/widget-updated.ts': "export const about = 'A widget changed.'",
    'src/listeners/change-updated.ts': "export default (_, { core }) => core.publish({ name: 'ticket-updated' })",
  }))

  expect(manifest).toMatchObject({
    offers: ['move-ticket', 'read-ticket', 'read-widget'],
    asks: ['read-change'],
    sends: ['ticket-updated', 'widget-updated'],
    listensTo: ['change-updated'],
    agentTools: ['read-ticket'],
    answersForOthers: { 'read-widget': ['all'] },
  })
  expect(definitions.find(({ name }) => name === 'read-widget')).toMatchObject({ kind: 'query', about: 'One widget.' })
  expect(definitions).toHaveLength(7)
})

test.each([
  ['a misspelled query', { 'src/queries/read-tikcet.ts': ANSWER }, 'knows no query read-tikcet'],
  ['a command among the queries', { 'src/queries/move-ticket.ts': ANSWER }, 'belongs in commands'],
  ['a second meaning for a known name', { 'src/queries/read-ticket.ts': OWN_QUERY }, 'already describes read-ticket'],
  ['a file without a default export', { 'src/queries/read-ticket.ts': 'export const size = 1' }, 'default export'],
  ['a job without a moment', { 'src/jobs/refresh.ts': ANSWER }, 'everySeconds'],
  ['a listener for no event', { 'src/listeners/ticket-moved.ts': ANSWER }, 'nobody defines ticket-moved'],
  ['a question nobody answers', { 'src/domain/ask.ts': "core.request('read-tikcet')" }, 'nobody defines read-tikcet'],
  ['a main file', { 'src/main.ts': '' }, 'Forge makes the entry'],
])('refuses %s', async (_, files, reason) => {
  await expect(describePlugin(makePlugin(files as Record<string, string>))).rejects.toThrow(reason)
})

test('a manifest repeats nothing, but may name what another plugin defines', async () => {
  const files = { 'src/listeners/widget-updated.ts': ANSWER }
  const { manifest } = await describePlugin(makePlugin(files, { listensTo: ['widget-updated'] }))

  expect(manifest.listensTo).toEqual(['widget-updated'])
  await expect(describePlugin(makePlugin({}, { offers: [] }))).rejects.toThrow('"offers" is worked out')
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
