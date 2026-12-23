import { afterAll, beforeAll, expect, test } from 'bun:test'
import { join } from 'node:path'

import type { Answered, Request } from '@imhalawa/forge-sdk/core-types'
import { Core } from '../src/core'
import { CLIENT, type Extra, makeFolder, makePlugin, waitForPlugins } from './fixtures'

const BOOK = {
  definitions: [{ name: 'read-item', kind: 'query', about: 'A book.', output: { required: ['title'] } }],
  offers: ['read-item'],
  sends: [],
}
const SIZE_NEEDED = { type: 'object', required: ['size'], properties: { size: { type: 'number' } } }
const SHIRT = {
  definitions: [{ name: 'read-item', kind: 'query', about: 'A shirt.', input: SIZE_NEEDED }],
  offers: ['read-item'],
  sends: [],
}
const OTHER_KIND = {
  definitions: [{ name: 'read-item', kind: 'command', about: 'Not a question.' }],
  offers: ['read-item'],
  sends: [],
}

const folder = makeFolder()
const core = new Core(folder, join(folder, 'core.sock'))

const add = (id: string, body: string, extra: Extra) =>
  core.plugins.addFolder(makePlugin(folder, id, `plugin.offer('read-item', ${body}).start()`, extra))

const ask = (request: Partial<Request>) => core.call(CLIENT, 'request', { name: 'read-item', ...request })

beforeAll(async () => {
  add('books', "({ address }) => address === 'books:bad' ? {} : { title: 'Widgets' }", BOOK)
  add('shirts', '({ input }) => ({ worn: input.size })', SHIRT)
  core.plugins.startInstalled()
  await waitForPlugins(core)
})

afterAll(() => core.stop())

test('an answer is checked against what its own plugin says', async () => {
  expect(await ask({ address: 'books:1' })).toEqual({ title: 'Widgets' })
  expect(await ask({ address: 'shirts:1', input: { size: 4 } })).toEqual({ worn: 4 })
  await expect(ask({ address: 'books:bad' })).rejects.toThrow('books answering read-item')
})

test('an input one plugin refuses does not stop the others', async () => {
  const answers = (await ask({ addresses: ['books:1', 'shirts:1'] })) as Answered[]

  expect(answers[0]?.value).toEqual({ title: 'Widgets' })
  expect(answers[1]?.problem).toMatchObject({ code: 'invalid-input' })
})

test('a name that is a query in one plugin cannot be a command in another', async () => {
  add('hats', '() => ({})', OTHER_KIND)
  core.plugins.startInstalled()

  const hats = core.plugins.all().find(({ id }) => id === 'hats')
  expect(hats?.problem).toContain('is a command in hats and a query in')
})
