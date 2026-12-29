import { expect, test } from 'bun:test'

import { drawingProblem } from '../page/src/domain/drawable-rows'
import { foundIn } from '../page/src/domain/find'
import { filterTree } from '../page/src/domain/filtered-tree'
import { isReviewable, reviewerIn, unansweredAsks } from '../page/src/domain/plugin-needs'
import { toDraft, toValues, type Fields } from '../page/src/domain/settings-fields'
import type { Manifest, PluginOverview } from '../page/src/domain/plugin'

const plugin = (id: string, manifest: Partial<Manifest>, state: PluginOverview['state'] = 'running') =>
  ({ id, name: id, version: '1.0.0', isOn: true, state, manifest }) as PluginOverview

test('names what a plugin asks that nobody running offers', () => {
  const asker = plugin('acme', { offers: [], asks: ['read-note', 'note-updated', 'link-added'] })
  const stopped = plugin('notes', { offers: ['read-note'] }, 'stopped')
  const sender = plugin('news', { offers: [], sends: ['note-updated'] })

  expect(unansweredAsks(asker, [asker, stopped, sender])).toEqual(['read-note'])
})

test('only the folders of the plugin that offers a review can be reviewed', () => {
  const reviewer = reviewerIn([plugin('acme', { offers: ['read-review'] })])

  expect(isReviewable('acme:/tmp/widget', reviewer)).toBe(true)
  expect(isReviewable('work:ACME-1', reviewer)).toBe(false)
  expect(isReviewable('acme:/tmp/widget', reviewerIn([]))).toBe(false)
})

test('a review plugin that answers for folders reviews those, not its own addresses', () => {
  const answersForOthers = { 'read-review': ['git'] }
  const reviewer = reviewerIn([plugin('review', { offers: ['read-review'], answersForOthers })])

  expect(isReviewable('git:/tmp/widget', reviewer)).toBe(true)
  expect(isReviewable('review:/tmp/widget', reviewer)).toBe(false)
})

test('keeps the parents of a row that matches the filter', () => {
  const tree = [
    { address: 'a:1', node: { label: 'Widget' }, children: [{ address: 'a:2', node: { label: 'Gadget' } }] },
    { address: 'a:3', node: { label: 'Other' } },
  ]

  expect(filterTree(tree, 'gadget').map(row => row.address)).toEqual(['a:1'])
})

test('a row action runs a command or opens an address', () => {
  const rootWith = (action: object) => ({ roots: [{ address: 'a:1', node: { label: 'Widget', actions: [action] } }] })

  expect(typeof drawingProblem(rootWith({ label: 'Go' }))).toBe('string')
  expect(drawingProblem(rootWith({ label: 'Go', open: 'acme:1' }))).toBeUndefined()
  expect(drawingProblem(rootWith({ label: 'Go', command: 'add-note' }))).toBeUndefined()
})

test('a page of another plugin is only drawn when its rows can be read', () => {
  const inner = { address: 'a:2', node: { label: 'Gadget', rows: [{ label: 'Part' }] } }
  const good = { roots: [{ address: 'a:1', node: { label: 'Widget' }, children: [inner] }] }
  const bad = { roots: [{ address: 'a:1', node: { label: 'Widget', rows: [{ label: 'Part', counts: 3 }] } }] }

  expect(drawingProblem(good)).toBeUndefined()
  expect(drawingProblem(bad)).toContain('counts')
  expect(drawingProblem({})).toContain('roots')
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

test('keeps only the search answers that can be drawn and found something', () => {
  const roots = [{ address: 'notes:1', node: { label: 'Widget' } }]
  const answers = [
    { plugin: 'broken', pluginName: 'Broken', answer: { roots: 'no' } },
    { plugin: 'empty', pluginName: 'Empty', answer: { roots: [] } },
    { plugin: 'notes', pluginName: 'Notes', answer: { roots } },
  ]

  expect(foundIn(answers)).toEqual([{ plugin: 'notes', pluginName: 'Notes', roots }])
})
