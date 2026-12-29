import { expect, test } from 'bun:test'

import { contributionsOf } from '../page/src/domain/contributions'
import { runAt } from '../page/src/domain/empty-content'
import type { PluginOverview } from '../page/src/domain/plugin'

test('a run goes to the plugin that declares it, when that plugin offers the command', () => {
  const run = (command: string) => ({ title: command, command, icon: 'story' })
  const contributes = { topActions: [run('add-note'), run('read-ticket')] }
  const manifest = { offers: ['add-note'], contributes }
  const plugin = { id: 'notes', name: 'Notes', state: 'running', manifest } as unknown as PluginOverview

  const running = contributionsOf([plugin]).topActions.map(action => runAt(action, 'jira:PAY-1'))

  expect(running).toMatchObject([{ name: 'add-note', provider: 'notes' }, { name: 'read-ticket' }])
  expect(running[1]).not.toHaveProperty('provider', 'notes')
})
