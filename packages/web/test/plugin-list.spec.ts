import { expect, test } from 'bun:test'

import type { PluginOverview } from '../page/src/domain/plugin'
import { partsShown, pluginHash, selectedPlugin, shownState } from '../page/src/domain/plugin-list'

const plugin = (id: string, state: PluginOverview['state'] = 'running', isOn = true) =>
  ({ id, name: id, version: '1.0.0', isOn, state }) as PluginOverview

const both = [plugin('acme'), plugin('widget')]

test('shows the plugin in the address, else the first one', () => {
  expect(selectedPlugin(both, 'widget')?.id).toBe('widget')
  expect(selectedPlugin(both)?.id).toBe('acme')
  expect(selectedPlugin(both, 'gone')?.id).toBe('acme')
  expect(selectedPlugin([], 'acme')).toBeUndefined()
})

test('a plugin has its own address', () => {
  expect(pluginHash('acme widget')).toBe('#/plugins/acme%20widget')
})

test('a switched off plugin reads as off, unless it runs elsewhere', () => {
  expect(shownState(plugin('acme', 'stopped', false))).toBe('off')
  expect(shownState(plugin('acme', 'failed'))).toBe('failed')
  expect(shownState(plugin('acme', 'elsewhere', false))).toBe('elsewhere')
})

test('a narrow page shows the list or one plugin, never both', () => {
  expect(partsShown(true)).toEqual({ isListShown: true, isCardShown: false })
  expect(partsShown(true, 'acme')).toEqual({ isListShown: false, isCardShown: true })
  expect(partsShown(false)).toEqual({ isListShown: false, isCardShown: true })
})
