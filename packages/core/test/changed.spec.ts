import { afterAll, expect, test } from 'bun:test'
import { join } from 'node:path'

import { coreCalls } from '@imhalawa/forge-sdk/core-calls'
import { Core } from '../src/core'
import { makeFolder } from './fixtures'

const folder = makeFolder()
const core = new Core(folder, join(folder, 'core.sock'))

afterAll(() => core.stop())

test('any plugin says an address changed without describing an event', async () => {
  const sdk = coreCalls(async (method, event) => {
    expect(method).toBe('publish')
    return core.commit('acme', { events: [event as { name: string; address: string }] })
  })

  await sdk.changed('acme:widget')

  const [event] = core.store.events.after(['view-updated'], 0)
  expect(event?.address).toBe('acme:widget')
})
