import type { Container, View } from '@imhalawa/forge-sdk/contributes'
import { expect, test } from 'bun:test'

import type { Added, Contributions } from '../page/src/domain/contributions'
import {
  fallbackHash, hashOf, heldViews, keptFor, leadView, openers, paneOpeners, ribbonHash, rowActions, servedOf,
  unloadOf, viewAt,
} from '../page/src/domain/module-views'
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

const served = { ...inspect, url: '/plugins/widget/1.0.0/all.js?v=1' }

test('a changed plugin leaves only when no unsent text would go with it', () => {
  expect(unloadOf(served.url, [served], true)).toBe('keep')
  expect(unloadOf(served.url, [], false)).toBe('drop')
  expect(unloadOf(served.url, [{ ...served, url: `${served.url}1` }], true)).toBe('ask')
})

test('keeps a place for a view that left, without its module or its buttons', () => {
  const [left] = heldViews([served], [])

  expect(left).toEqual({ ...served, url: undefined, opens: undefined, isGone: true })
  expect(openers([left!], 'acme:api')).toEqual([])
  expect(heldViews([served], [{ ...served, url: `${served.url}1` }])).toEqual([])
})

test('holds back only the plugin with unsent text, without its row buttons', () => {
  const other = { ...inspect, key: 'gadget:all', plugin: 'gadget' }
  const shown = { views: [served], containers: [{ key: 'widget:side', plugin: 'widget' }],
    widgets: [] } as unknown as Contributions
  const next = { views: [other], containers: [], widgets: [], announce: ['gadget-made'] } as unknown as Contributions
  const held = keptFor(['widget'], shown, next)

  expect(held.views).toEqual([other, { ...served, opens: undefined }])
  expect(held.containers).toEqual(shown.containers)
  expect(held.announce).toEqual(['gadget-made'])
})

test('Home that is switched off leaves its address to Work, or to Plugins', () => {
  const home = { ...inspect, key: 'home:home', route: 'home' }

  expect(viewAt([home], 'home')?.view).toBe(home)
  expect(viewAt([{ ...home, isGone: true } as Added<View>], 'home')).toBeUndefined()
  expect(fallbackHash('home', false, false, '#/work')).toBeUndefined()
  expect(fallbackHash('home', true, false, '#/work')).toBe('#/work')
  expect(fallbackHash('home', true, false)).toBe('#/plugins')
  expect(fallbackHash('home', true, true, '#/work')).toBe('#/home')
  expect(fallbackHash('home:home', true, true, '#/work')).toBeUndefined()
})

test('a ribbon item leads to the last open tab of its page, else to its route', () => {
  const pages = [{ hash: '#/widget/acme%3A1' }, { hash: '#/view/other%3Aall/x' }, { hash: '#/widget/acme%3A2' }]

  expect(ribbonHash(inspect, 'widget:all', pages)).toBe('#/widget/acme%3A2')
  expect(ribbonHash(inspect, 'widget:all', [])).toBe('#/widget')
  expect(ribbonHash({ ...inspect, route: undefined }, 'widget:all', pages)).toBe('#/view/widget:all')
  expect(leadView([{ page: 'gone:all' }, { page: 'widget:all' }], [inspect])).toBe(inspect)
})

test('finds the right pane section that opens an address', () => {
  const section = { ...inspect, key: 'widget:talk', where: undefined, in: 'widget:side' } as Added<View>
  const right = { key: 'widget:side', where: 'right' } as Added<Container>
  const left = { key: 'widget:side', where: 'left' } as Added<Container>

  expect(paneOpeners([inspect, section], [right], 'acme:api')).toEqual([section])
  expect(paneOpeners([section], [left], 'acme:api')).toEqual([])
  expect(paneOpeners([section], [right], 'other:api')).toEqual([])
})
