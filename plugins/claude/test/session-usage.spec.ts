import { expect, test } from 'bun:test'

import { report } from '../src/commands/report-session-state'
import readSession from '../src/queries/read-session'
import { fakeCore } from './fake-core'

const id = '11111111-1111-4111-8111-111111111111'
const settings = { folderAddress: 'git:{folder}' } as never

test('a session keeps the context it last reported and adds up the tokens of its turns', async () => {
  const { core } = fakeCore()
  const changed: string[] = []
  const told = { ...core, changed: async (address: string) => changed.push(address) } as never
  const facts = () => readSession({ address: `claude:${id}`, core: told, settings } as never)

  await report(told, settings, { session: id, state: 'working', context: { percent: 40 }, turnTokens: 1000 })
  await report(told, settings, { session: id, state: 'working', turnTokens: 500 })
  expect(await facts()).toMatchObject({ context: 40, tokens: 1500 })
  await report(told, settings, { session: id, state: 'working', context: { percent: 40 } })
  expect(changed).toEqual([`claude:${id}`, `claude:${id}`])

  await report(told, settings, { session: id, state: 'working', context: {} })
  expect((await facts())!.context).toBeUndefined()
  expect((await facts())!.tokens).toBe(1500)
})
