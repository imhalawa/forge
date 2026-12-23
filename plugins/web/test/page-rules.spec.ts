import { expect, test } from 'bun:test'

import { filterTree } from '../page/src/library/filter-tree'
import { addressFor, isReviewable, reviewSources, unansweredAsks } from '../page/src/library/plugin-needs'
import { toDraft, toValues, type Fields } from '../page/src/library/settings-fields'
import type { Manifest, PluginOverview } from '../page/src/library/types'

const plugin = (id: string, manifest: Partial<Manifest>, state: PluginOverview['state'] = 'running') =>
  ({ id, name: id, version: '1.0.0', isOn: true, state, manifest }) as PluginOverview

test('names what a plugin asks that nobody running offers', () => {
  const asker = plugin('acme', { offers: [], asks: ['note.read@1', 'note.changed@1', 'core.link-added@1'] })
  const stopped = plugin('notes', { offers: ['note.read@1'] }, 'stopped')
  const sender = plugin('news', { offers: [], sends: ['note.changed@1'] })

  expect(unansweredAsks(asker, [asker, stopped, sender])).toEqual(['note.read@1'])
})

test('takes the review and code addresses from who offers them', () => {
  const reviewer = plugin('acme', { offers: ['review.read@1'] })
  const coder = plugin('folder', { offers: ['code.diff@1'] })
  const sources = reviewSources([reviewer, coder])

  expect(sources).toEqual({ review: 'acme', code: 'folder' })
  expect(isReviewable('folder:/tmp/widget', sources)).toBe(true)
  expect(isReviewable('work:ACME-1', sources)).toBe(false)
  expect(addressFor('acme', 'folder:/tmp/widget')).toBe('acme:/tmp/widget')
})

test('keeps the parents of a row that matches the filter', () => {
  const tree = [
    { address: 'a:1', node: { label: 'Widget' }, children: [{ address: 'a:2', node: { label: 'Gadget' } }] },
    { address: 'a:3', node: { label: 'Other' } },
  ]

  expect(filterTree(tree, 'gadget').map(row => row.address)).toEqual(['a:1'])
})

const fields: Fields = {
  token: { secret: true, default: { env: 'ACME_TOKEN' } },
  limit: { type: 'integer', default: 5 },
  isLoud: { type: 'boolean' },
  extra: { type: 'object' },
}

test('saves a secret as a variable name and leaves defaults out', () => {
  const draft = { ...toDraft(fields, { token: { env: 'ACME_TOKEN' }, limit: 5 }), isLoud: true, extra: '{"a":1}' }
  const { values, problems } = toValues(fields, draft, { token: { env: 'ACME_TOKEN' }, limit: 5 })

  expect(problems).toEqual([])
  expect(values).toEqual({ isLoud: true, extra: { a: 1 } })
})

test('says which field is not valid JSON', () => {
  const { problems } = toValues(fields, { extra: '{' }, {})

  expect(problems).toEqual(['extra is not valid JSON.'])
})
