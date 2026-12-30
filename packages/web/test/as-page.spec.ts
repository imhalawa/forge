import { expect, test } from 'bun:test'

import { asPage } from '../src/adapters/as-page'

const sent = async (method: string, parameters: Record<string, unknown>) => {
  let seen: unknown
  await asPage(async (_, params) => (seen = params), 'real')(method, parameters)
  return seen
}

test('puts the page key on requests only, over anything the browser sent', async () => {
  expect(await sent('request', { name: 'x', pageKey: 'forged' })).toEqual({ name: 'x', pageKey: 'real' })
  expect(await sent('store.get', { key: 'a' })).toEqual({ key: 'a' })
})
