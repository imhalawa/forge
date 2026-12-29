import { expect, test } from 'bun:test'
import type { View } from '@imhalawa/forge-sdk/contributes'

import { activeAddressOf, type Added } from '../page/src/domain/contributions'
import { drawingProblem } from '../page/src/domain/drawable-rows'
import { foundIn, isAwaited } from '../page/src/domain/find'
import { filterTree } from '../page/src/domain/filtered-tree'
import { viewAt } from '../page/src/domain/module-views'
import { unansweredAsks } from '../page/src/domain/plugin-needs'
import { toDraft, toValues, type Fields } from '../page/src/domain/settings-fields'
import type { Manifest, PluginOverview } from '../page/src/domain/plugin'
import { closesBottom, isOnAddress, type Place } from '../page/src/domain/place'

const plugin = (id: string, manifest: Partial<Manifest>, state: PluginOverview['state'] = 'running') =>
  ({ id, name: id, version: '1.0.0', isOn: true, state, manifest }) as PluginOverview

test('names what a plugin asks that nobody running offers', () => {
  const asker = plugin('acme', { offers: [], asks: ['read-note', 'note-updated', 'link-added'] })
  const stopped = plugin('notes', { offers: ['read-note'] }, 'stopped')
  const sender = plugin('news', { offers: [], sends: ['note-updated'] })

  expect(unansweredAsks(asker, [asker, stopped, sender])).toEqual(['read-note'])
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
  const notes = { plugin: 'notes', title: 'Notes', icon: 'story' }
  const answers = [
    { ...notes, plugin: 'broken', answer: { roots: 'no' } },
    { ...notes, plugin: 'empty', answer: { roots: [] } },
    { ...notes, answer: { roots } },
  ]

  expect(foundIn(answers)).toEqual([{ ...notes, roots }])
})

test('a search with nothing to ask is not waited for', () => {
  expect(isAwaited('', 'tree:search widget')).toBe(false)
  expect(isAwaited('tree:search widget', '')).toBe(true)
  expect(isAwaited('tree:search widget', 'tree:search widget')).toBe(false)
})

test('only a page on an address takes the whole bench, and only one that says so closes the bottom panel', () => {
  const home = { current: 'home:home', view: { key: 'home:home' } } as Place
  const review = { current: 'acme:all', address: 'acme:1', view: { hides: ['bottom'] } } as unknown as Place

  expect([isOnAddress(home), closesBottom(home)]).toEqual([false, false])
  expect([isOnAddress(review), closesBottom(review)]).toEqual([true, true])
})

test('a page with an address that hides nothing stays an ordinary page', () => {
  const task = { current: 'acme:work', address: 'acme:1', view: { key: 'acme:work' } } as Place

  expect(isOnAddress(task)).toBe(false)
})

test('a routed page keeps the item under its address', () => {
  const views = [{ key: 'acme:work', where: 'page', module: 'page/work.js', route: 'work' }] as Added<View>[]

  expect(viewAt(views, 'work', 'acme:1', 'acme:2')).toMatchObject({ address: 'acme:1', item: 'acme:2' })
})

test('the active work of a page is what commands run on', () => {
  const route = { page: 'work', name: 'acme:1' }
  const place = { current: 'acme:work', address: 'acme:1', view: { key: 'acme:work' } } as Place
  const active = { at: 'acme:1', address: 'acme:2', scope: 'acme:2', all: [], part: [] }

  expect(activeAddressOf(route, place, active)).toBe('acme:2')
  expect(activeAddressOf(route, place)).toBe('acme:1')
})
