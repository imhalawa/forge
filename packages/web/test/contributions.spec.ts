import type { Contributes } from '@imhalawa/forge-sdk/contributes'
import { expect, test } from 'bun:test'

import { activeAddressOf, contributionsOf } from '../page/src/domain/contributions'
import type { PluginOverview } from '../page/src/domain/plugin'
import { countProblem } from '../page/src/domain/drawable-rows'

const running = (id: string, contributes: Contributes, state = 'running') =>
  ({ id, name: id, state, manifest: { contributes } }) as unknown as PluginOverview
const page = (id: string, order?: number) => ({ ribbon: [{ id, title: id, icon: 'story', page: 'all', order }] })

test('orders what running plugins add, and names whose each reference is', () => {
  const plugins = [running('beta', page('b')), running('acme', page('a')), running('late', page('c', 1)),
    running('gone', page('d'), 'stopped')]

  expect(contributionsOf(plugins).ribbon.map(({ key }) => key)).toEqual(['late:c', 'acme:a', 'beta:b'])
  expect(contributionsOf(plugins).ribbon[0]?.page).toBe('late:all')
})

test('widgets come in their order, then by plugin name', () => {
  const widget = (id: string, order?: number) => ({ widgets: [{ id, title: id, icon: 'story', size: 1, order }] })
  const plugins = [running('beta', widget('b') as Contributes), running('acme', widget('a') as Contributes),
    running('late', widget('c', 0) as Contributes)]

  expect(contributionsOf(plugins).widgets.map(({ key }) => key)).toEqual(['late:c', 'acme:a', 'beta:b'])
})

test('a page word stays, and a view id belongs to its plugin', () => {
  const view = { id: 'list', title: 'List', icon: 'story', rows: 'list-notes', in: 'other:side' }
  const [added] = contributionsOf([running('notes', { views: [{ ...view, pages: ['work', 'all'] }] })]).views

  expect(added?.in).toBe('other:side')
  expect(added?.pages).toEqual(['work', 'notes:all'])
})

test('the active address is that of the shown page', () => {
  expect(activeAddressOf({ page: 'home' }, { current: 'home' })).toBeUndefined()
})

test('a count has an amount', () => {
  expect(countProblem({ amount: 2, text: '2 notes' })).toBeUndefined()
  expect(typeof countProblem({ amount: 'two' })).toBe('string')
  expect(typeof countProblem(undefined)).toBe('string')
})
