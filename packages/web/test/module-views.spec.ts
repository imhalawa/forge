import type { View } from '@imhalawa/forge-sdk/contributes'
import { expect, test } from 'bun:test'

import type { Added } from '../page/src/domain/contributions'
import { hashOf, openers, rowActions, servedOf, viewAt } from '../page/src/domain/module-views'
import type { PluginOverview } from '../page/src/domain/plugin'

const widget = { id: 'widget', version: '1.0.0', built: '7' } as PluginOverview
const view = { id: 'all', title: 'All', icon: 'story', where: 'page', module: 'page/all.js', style: 'page/styles.css' }

test('serves a module and its style from the built page folder', () => {
  expect(servedOf(widget, view as View)).toEqual({
    url: '/plugins/widget/1.0.0/all.js?v=7',
    styleUrl: '/plugins/widget/1.0.0/styles.css?v=7',
  })
  expect(servedOf(widget, { ...view, module: undefined, style: undefined, rows: 'list-all' } as View)).toEqual({})
})

const inspect = {
  key: 'widget:all', id: 'all', plugin: 'widget', route: 'widget', opens: ['acme:'], title: 'Inspect', icon: 'story',
  where: 'page', module: 'page/all.js',
} as Added<View>

test('finds the page view of a route and of an address', () => {
  expect(hashOf(inspect, 'acme:api')).toBe('#/widget/acme%3Aapi')
  expect(viewAt([inspect], 'widget', 'acme:api')).toEqual({ view: inspect, address: 'acme:api' })
  expect(viewAt([inspect], 'view', 'widget:all', 'acme:api')).toEqual({ view: inspect, address: 'acme:api' })
  expect(viewAt([inspect], 'plugins')).toBeUndefined()
  expect(openers([inspect], 'acme:api')).toEqual([inspect])
  expect(openers([inspect], 'other:api')).toEqual([])
})

test('adds a row button for a view no action opens yet', () => {
  expect(rowActions([], 'acme:api', [inspect])).toEqual([{ label: 'Inspect', icon: 'story', open: 'acme:api' }])
  expect(rowActions([{ label: 'Go', open: 'acme:api' }], 'acme:api', [inspect])).toHaveLength(1)
})
