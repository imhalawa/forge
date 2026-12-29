import type { View } from '@imhalawa/forge-sdk/contributes'
import { expect, test } from 'bun:test'

import { servedOf } from '../page/src/domain/module-views'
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
