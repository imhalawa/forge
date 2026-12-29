import { expect, test } from 'bun:test'

import type { PluginOverview } from '../page/src/domain/plugin'
import { sessionQueriesOf } from '../page/src/domain/session-queries'

const plugin = (state: string, facts?: string) =>
  ({ state, manifest: { contributes: facts ? { sessions: { facts } } : {} } }) as unknown as PluginOverview

test('asks about sessions by the names a running plugin declares', () => {
  const plugins = [plugin('running'), plugin('stopped', 'read-old'), plugin('running', 'read-acme')]

  expect(sessionQueriesOf(plugins)).toEqual({ facts: 'read-acme' })
  expect(sessionQueriesOf([plugin('running')])).toBeUndefined()
})
