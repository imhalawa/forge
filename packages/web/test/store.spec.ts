import { afterAll, beforeEach, expect, test } from 'bun:test'

const real = { fetch: globalThis.fetch, location: globalThis.location }
const sent: string[] = []
let answer: () => Promise<unknown> = async () => ({ value: 'widget' })

Object.assign(globalThis, { location: { hash: '' } })
Object.assign(globalThis, { localStorage: globalThis.localStorage ?? { getItem: () => null, length: 0 } })

const { coreApi, refresh, refreshStale } = await import('../page/src/core-client/core-api')
const { makeStore } = await import('../page/src/core-client/store')
const { readKept } = await import('../page/src/core-client/view-slice')
const { readHistory } = await import('../page/src/core-client/feed-slice')

const question = { method: 'request', params: { name: 'read-widget', address: 'acme:1' } }
const held = (store: ReturnType<typeof makeStore>) => coreApi.endpoints.ask.select(question)(store.getState()).data

beforeEach(() => {
  sent.length = 0
  answer = async () => ({ value: 'widget' })
  globalThis.fetch = (async (_: unknown, init: { body: string }) => {
    sent.push(init.body)
    return Response.json(await answer())
  }) as unknown as typeof fetch
})

afterAll(() => Object.assign(globalThis, real))

const subscribe = (store: ReturnType<typeof makeStore>) => store.dispatch(coreApi.endpoints.ask.initiate(question))

test('asks the core once for two parts of the page', async () => {
  const store = makeStore()

  await Promise.all([subscribe(store), subscribe(store)])

  expect(sent).toHaveLength(1)
  expect(held(store)?.answer).toBe('widget')
})

test('asks again after an answer that was on its way when something changed', async () => {
  const store = makeStore()
  const gate = Promise.withResolvers<unknown>()
  answer = () => gate.promise
  const first = subscribe(store)

  const changed = store.dispatch(refreshStale('everything'))
  answer = async () => ({ value: 'gadget' })
  gate.resolve({ value: 'widget' })
  await Promise.all([first, changed])

  expect(held(store)?.answer).toBe('gadget')
})

test('keeps the last answer when the core fails, and drops the problem when it answers', async () => {
  const store = makeStore()
  await subscribe(store)
  answer = async () => ({ problem: { code: 'failed', message: 'No.' } })

  await store.dispatch(refresh(question))

  expect(held(store)).toEqual({ answer: 'widget', problem: { code: 'failed', message: 'No.' } })
  answer = async () => ({ value: 'gadget' })
  await store.dispatch(refresh(question))
  expect(held(store)).toEqual({ answer: 'gadget' })
})

test('reads the history again from the start when it follows other names', async () => {
  const store = makeStore()
  const stored = [{ id: 1, at: 1, name: 'a', data: {} }]
  answer = async () => ({ value: sent.length === 1 ? stored : [] })
  await store.dispatch(readHistory(['a']))

  await store.dispatch(readHistory(['a', 'b']))

  expect(store.getState().feed.told).toEqual([])
  expect(sent.at(-1)).toContain('"after":0')
})

test('reads what the page kept before, but not its key', () => {
  const kept: Record<string, string> = {
    'forge-web-tree-shown': 'false', 'forge-web-key': 'secret', 'forge-web-broken': '{', other: '1',
  }
  const names = Object.keys(kept)
  const storage = { length: names.length, key: (at: number) => names[at], getItem: (name: string) => kept[name] }

  expect(readKept(storage as unknown as Storage)).toEqual({ 'tree-shown': false })
})
