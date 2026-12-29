import { expect, test } from 'bun:test'

import { addsOf, homeFirst, usesOf, viewTabs } from '../page/src/domain/manifest-facts'
import type { Manifest, PluginOverview } from '../page/src/domain/plugin'

const settings = {
  properties: {
    size: { title: 'Size' },
    key: { title: 'Key', secret: true, default: { env: 'ACME_KEY' } },
    servers: { additionalProperties: { properties: { token: { title: 'Server token', secret: true } } } },
  },
}
const manifest = { uses: { programs: ['widget'], websites: [] } } as unknown as Manifest

const withView = (id: string, view: string, state: PluginOverview['state'] = 'running') =>
  ({ id, state, manifest: { views: [{ id: view, title: view, icon: 'story' }] } }) as unknown as PluginOverview

test('says which programs and secrets a plugin uses, also the secrets inside a setting', () => {
  expect(usesOf(manifest, settings)).toEqual([
    { label: 'Programs', names: ['widget'] },
    { label: 'Secrets', names: ['ACME_KEY', 'Server token'] },
  ])
})

test('every page of a running plugin is a tab, with the work first', () => {
  const plugins = [withView('notes', 'all'), withView('gone', 'all', 'stopped'), withView('tree', 'work')]
  const addresses = homeFirst(viewTabs(plugins)).map(({ address }) => address)
  expect(addresses).toEqual(['tree:work', 'notes:all'])
})

test('lists what a plugin adds to the page', () => {
  expect(addsOf({ ribbon: [{ id: 'notes', title: 'Notes', icon: 'story', page: 'all' }] }))
    .toEqual([{ label: 'Ribbon', names: ['Notes'] }])
  expect(addsOf(undefined)).toEqual([])
})
