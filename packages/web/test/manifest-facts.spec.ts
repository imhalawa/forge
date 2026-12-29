import { expect, test } from 'bun:test'

import { addsOf, usesOf } from '../page/src/domain/manifest-facts'
import type { Manifest } from '../page/src/domain/plugin'

const settings = {
  properties: {
    size: { title: 'Size' },
    key: { title: 'Key', secret: true, default: { env: 'ACME_KEY' } },
    servers: { additionalProperties: { properties: { token: { title: 'Server token', secret: true } } } },
  },
}
const manifest = { uses: { programs: ['widget'], websites: [] } } as unknown as Manifest

test('says which programs and secrets a plugin uses, also the secrets inside a setting', () => {
  expect(usesOf(manifest, settings)).toEqual([
    { label: 'Programs', names: ['widget'] },
    { label: 'Secrets', names: ['ACME_KEY', 'Server token'] },
  ])
})

test('lists what a plugin adds to the page', () => {
  expect(addsOf({ ribbon: [{ id: 'notes', title: 'Notes', icon: 'story', page: 'all' }] }))
    .toEqual([{ label: 'Sidebar icons', names: ['Notes'] }])
  expect(addsOf(undefined)).toEqual([])

  const count = { id: 'count', title: 'Count', icon: 'story', size: 1 as const, module: 'page/count.js' }
  expect(addsOf({ widgets: [count] })).toEqual([
    { label: 'Widgets', names: ['Count'] }, { label: 'Other', names: ['Runs code in this page'] },
  ])
})
